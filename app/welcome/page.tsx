"use client";

import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, MessageCircle, Users } from 'lucide-react';
import SiteShell from '../components/SiteShell';

type RegistrationStatus = {state:'loading'|'ready'|'missing'|'error';kind?:string;whatsappInvite?:string|null};

export default function WelcomePage(){
  const [status,setStatus]=useState<RegistrationStatus>({state:'loading'});
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    setStatus({state:'loading'});
    fetch('/api/registration-status',{credentials:'same-origin',cache:'no-store',signal:controller.signal})
      .then(async response=>{
        if(!response.ok)throw new Error('Registration could not be checked.');
        const result=await response.json() as {registered?:boolean;kind?:string;whatsappInvite?:string|null};
        if(active)setStatus(result.registered===true?{state:'ready',kind:result.kind,whatsappInvite:result.whatsappInvite}:{state:'missing'});
      })
      .catch(()=>{if(active)setStatus({state:'error'});});
    return()=>{active=false;controller.abort();};
  },[attempt]);
  const heading=status.kind==='proposal'?'Your idea is saved.':status.kind==='contact'?'Thanks for reaching out.':status.kind==='checkin'?'Your reflection is saved.':'You’re registered.';

  return <SiteShell>
    <div className="welcome-shell section-shell">
      {status.state==='loading'?<section className="welcome-state" aria-live="polite" aria-busy="true"><span className="welcome-status-icon"><Users size={32}/></span><span className="eyebrow">ONE MOMENT</span><h1>Checking your registration…</h1><p>Getting your next step ready.</p></section>:
      status.state==='ready'?<div className="welcome-layout">
        <section className="welcome-copy">
          <span className="welcome-confirmed"><CheckCircle2 size={18}/>Details saved</span>
          <h1>{heading}<br/><span>Let’s connect.</span></h1>
          {status.whatsappInvite ? <>
          <p>Meet your people on WhatsApp. Open the invitation, join the community, and say hello.</p>
          <div style={{marginTop:28}}>
          <a className="button primary whatsapp-join" href={status.whatsappInvite} target="_blank" rel="noopener noreferrer"><MessageCircle size={20}/>Join on WhatsApp<ArrowUpRight size={19}/></a>
          </div>
          <p className="welcome-link-note">Opens WhatsApp in a new tab. Your registration does not automatically add you to the group.</p>
          </> : <p>Your submission is saved. Contact the team for a community invitation.</p>}
          <div className="community-account-note"><strong>Make room for your next goal.</strong><p>A free account gives you a dashboard for learning groups and saved roadmaps.</p><a className="text-link" href="/signup">Create a free account ↗</a></div>
        </section>
        <aside className="welcome-art" aria-label="A community of curious minds">
          <img src="/images/community-background.png" alt="Blue figures gathering among soft yellow stars" width={1536} height={1024}/>
          <div><span className="eyebrow">YOUR PEOPLE ARE OUT THERE</span><p>Small steps.<br/>Shared possibilities.</p></div>
        </aside>
      </div>:
      <section className="welcome-state" aria-live="polite">
        <span className="welcome-status-icon"><Users size={32}/></span>
        <span className="eyebrow">YOUR FIRST STEP, TOGETHER</span>
        <h1>{status.state==='error'?'Let’s try that again.':'Let’s start with your details.'}</h1>
        <p>{status.state==='error'?'We couldn’t confirm your submission just now. Try again, or return to the registration form.':'Complete the registration form first. Once your details are saved, your WhatsApp invitation will be available here.'}</p>
        <div className="welcome-state-actions">{status.state==='error'&&<button className="button primary" onClick={()=>setAttempt(current=>current+1)}>Try again<ArrowUpRight size={18}/></button>}<a className={`button ${status.state==='error'?'secondary':'primary'}`} href="/join">Complete registration<ArrowUpRight size={18}/></a></div>
      </section>}
    </div>
  </SiteShell>;
}
