import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';

// Account integration uses only the local preview and synthetic identities.
const base = new URL(process.argv[2] || 'http://127.0.0.1:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname), 'Run this suite on a local preview only.');
const suffix = randomBytes(6).toString('hex');
const password = randomBytes(24).toString('hex');
const newPassword = randomBytes(24).toString('hex');
// Use a fresh HTTP/1 connection: portable Wrangler's older proxy has Undici transport issues.
function request(url, options) {
  return new Promise((resolve,reject)=>{
    const req=httpRequest(url,{method:options.method,agent:false,headers:{...options.headers,...(options.body?{'Content-Length':Buffer.byteLength(options.body)}:{})}},res=>{
      const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('error',reject);
      res.on('end',()=>{const headers=new Headers();for(let i=0;i<res.rawHeaders.length;i+=2)headers.append(res.rawHeaders[i],res.rawHeaders[i+1]);resolve(new Response(Buffer.concat(chunks),{status:res.statusCode,headers}));});
    });
    req.setTimeout(30_000,()=>req.destroy(new Error('Local request timed out')));req.on('error',reject);req.end(options.body);
  });
}
function client() {
  let cookie = '';
  let expectedMember = '';
  return {
    async call(path, {method='GET',body,origin=base.origin}={}) {
      const response = await request(new URL(path,base),{method,headers:{Connection:'close',...(cookie?{Cookie:cookie}:{}),...(expectedMember?{'X-Co-efficient-Member':expectedMember}:{}),...(body!==undefined?{'Content-Type':'application/json',Origin:origin}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
      const setCookie = response.headers.getSetCookie().find(value=>value.startsWith('coefficient_member='));
      if(setCookie) { assert.match(setCookie,/HttpOnly/); assert.match(setCookie,/SameSite=Lax/); cookie=setCookie.split(';')[0]; }
      const payload = await response.json();
      if(response.ok && 'user' in payload) expectedMember = payload.user?.id || '';
      assert.equal(response.headers.get('cache-control'),'no-store');
      return {status:response.status,data:payload};
    },
    copySession(other) { cookie=other.cookie; expectedMember=other.expectedMember; },
    switchCookie(other) { cookie=other.cookie; },
    get cookie(){return cookie;},
    get expectedMember(){return expectedMember;},
  };
}
const owner=client(), peer=client(), third=client(), anonymous=client();
for(const path of ['/api/groups','/api/roadmap']) assert.equal((await anonymous.call(path)).status,401);
assert.deepEqual((await anonymous.call('/api/auth/me')).data,{user:null});
const credentials = i=>({username:`qa_${suffix}_${i}`,displayName:`Local QA learner ${i}`,password});
const registrations=[];
for(const [i,visitor] of [[1,owner],[2,peer],[3,third]]){
  const result=await visitor.call('/api/auth/signup',{method:'POST',body:credentials(i)});
  assert.equal(result.status,201,result.data.error);
  assert.match(result.data.recoveryCode,/^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(result.data.user).sort(),['displayName','id','username']);
  registrations.push(result.data);
}
assert.equal((await anonymous.call('/api/auth/signup',{method:'POST',body:credentials(1)})).status,409);
const oldSession=client(); oldSession.copySession(owner);
assert.equal((await owner.call('/api/auth/me')).data.user.username,credentials(1).username);
console.log('PASS: free accounts, private cookies, and anonymous access restrictions.');

const groupInput={title:`Local QA ${suffix}`,topic:'Coding',goal:'Build a practice page',description:'Synthetic local test group',level:'Beginner',capacity:2,weeklyHours:2,availability:'Weekends'};
assert.equal((await anonymous.call('/api/groups',{method:'POST',body:groupInput})).status,401);
const created=await owner.call('/api/groups',{method:'POST',body:{...groupInput,ownerId:registrations[1].user.id}});
assert.equal(created.status,201,created.data.error);
const id=created.data.group.id;
assert.equal(created.data.group.ownerId,registrations[0].user.id);
assert.equal(created.data.group.memberCount,1);
assert.equal((await owner.call(`/api/groups/${id}/members`,{method:'DELETE',body:{}})).status,409);
try {
  const races=await Promise.all([peer,third].map(visitor=>visitor.call(`/api/groups/${id}/members`,{method:'POST',body:{}})));
  assert.deepEqual(races.map(result=>result.status).sort(),[200,409]);
  const winner=races[0].status===200?peer:third;
  const loser=winner===peer?third:peer;
  const repeated=await winner.call(`/api/groups/${id}/members`,{method:'POST',body:{}});
  assert.equal(repeated.status,200); assert.equal(repeated.data.group.memberCount,2);
  assert.equal((await loser.call(`/api/groups/${id}`,{method:'DELETE',body:{}})).status,403);
  assert.equal((await winner.call(`/api/groups/${id}/members`,{method:'DELETE',body:{}})).status,200);
  assert.equal((await loser.call(`/api/groups/${id}/members`,{method:'POST',body:{}})).status,200);
  console.log('PASS: real groups, owner protection, idempotent membership, and atomic capacity under concurrent joins.');

  const week={title:'Practice',milestone:'A first page',tasks:['Build the first section'],discussion:'What did you learn?',checkpoint:'Review progress'};
  const plan={inputs:{goal:`Local QA ${suffix}`,level:'Beginner',duration:2,hours:2,mode:'group'},weeks:[week,week],checked:['0-0']};
  assert.equal((await anonymous.call('/api/roadmap',{method:'PUT',body:plan})).status,401);
  assert.equal((await owner.call('/api/roadmap',{method:'PUT',body:plan})).status,200);
  assert.deepEqual((await owner.call('/api/roadmap')).data.plan,plan);
  assert.equal((await peer.call('/api/roadmap')).data.plan,null);
  const staleEditor=client(); staleEditor.copySession(owner); staleEditor.switchCookie(peer);
  const staleSave=await staleEditor.call('/api/roadmap',{method:'PUT',body:plan});
  assert.equal(staleSave.status,409); assert.equal(staleSave.data.code,'ACCOUNT_CHANGED');
  assert.equal((await peer.call('/api/roadmap')).data.plan,null);
  assert.equal((await owner.call('/api/roadmap',{method:'PUT',body:{...plan,checked:['9-9']}})).status,400);
  assert.deepEqual((await owner.call('/api/roadmap')).data.plan,plan);
  console.log('PASS: account-owned roadmap persistence, isolation, and invalid-progress rejection.');

  assert.equal((await anonymous.call('/api/auth/login',{method:'POST',body:{username:credentials(1).username,password:'wrong-password'}})).status,401);
  assert.equal((await anonymous.call('/api/auth/recover',{method:'POST',body:{username:credentials(1).username,recoveryCode:'wrong-code',newPassword}})).status,401);
  const recovered=await owner.call('/api/auth/recover',{method:'POST',body:{username:credentials(1).username,recoveryCode:registrations[0].recoveryCode,newPassword}});
  assert.equal(recovered.status,200,recovered.data.error);
  assert.notEqual(recovered.data.recoveryCode,registrations[0].recoveryCode);
  assert.deepEqual((await oldSession.call('/api/auth/me')).data,{user:null});
  assert.equal((await anonymous.call('/api/auth/recover',{method:'POST',body:{username:credentials(1).username,recoveryCode:registrations[0].recoveryCode,newPassword}})).status,401);
  assert.equal((await anonymous.call('/api/auth/login',{method:'POST',body:{username:credentials(1).username,password}})).status,401);
  const signedIn=await anonymous.call('/api/auth/login',{method:'POST',body:{username:credentials(1).username,password:newPassword}});
  assert.equal(signedIn.status,200);
  assert.deepEqual((await anonymous.call('/api/roadmap')).data.plan,plan);
  const revoked=client(); revoked.copySession(anonymous);
  assert.equal((await anonymous.call('/api/auth/logout',{method:'POST',body:{}})).status,200);
  assert.deepEqual((await revoked.call('/api/auth/me')).data,{user:null});
  console.log('PASS: recovery rotates code, revokes old sessions/password, preserves data; logout revokes the active session.');
} finally {
  assert.equal((await owner.call(`/api/groups/${id}`,{method:'DELETE',body:{}})).status,200);
  assert.equal((await owner.call('/api/groups')).data.groups.some(group=>group.id===id),false);
  for(const visitor of [owner,peer,third]) await visitor.call('/api/auth/logout',{method:'POST',body:{}});
}
console.log('PASS: synthetic group removed. Synthetic account records remain only in the local test database.');
// Keep the early-body rejection last: older portable Wrangler proxies can poison their next forwarded request.
assert.equal((await owner.call('/api/auth/signup',{method:'POST',body:credentials(1),origin:'https://unrelated.invalid'})).status,403);
console.log('PASS: cross-origin credential writes rejected.');
