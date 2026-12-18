"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Compass, Plus, Route, Users } from "lucide-react";
import { useMember } from "./MemberShell";
import { GroupCard, useGroups } from "./Groups";
import { MemberRequestError, memberRequest, signInForCurrentPage } from "./member-api";

type RoadmapSummary = { inputs: { goal: string; duration: number; hours: number }; checked: string[]; weeks: { tasks: string[] }[] };
export default function DashboardPage() {
  const member = useMember();
  const { groups, setGroups, loading: groupsLoading, error: groupsError, refresh } = useGroups();
  const [plan, setPlan] = useState<RoadmapSummary | null>(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState("");
  const mine = groups.filter(group => group.isMember);
  useEffect(() => {
    let active = true;
    memberRequest<{ plan: RoadmapSummary | null }>("/api/roadmap", "GET", undefined, member.id).then(result => { if (active) setPlan(result.plan); }).catch(caught => {
      if (!active) return;
      if (caught instanceof MemberRequestError && caught.status === 401) { signInForCurrentPage(); return; }
      setPlanError("Your saved roadmap could not be loaded. Open the planner to try again.");
    }).finally(() => { if (active) setPlanLoading(false); });
    return () => { active = false; };
  }, [member.id]);
  const totalTasks = plan?.weeks.reduce((total, week) => total + week.tasks.length, 0) || 0;
  const completeTasks = plan?.checked.length || 0;
  const progress = totalTasks ? Math.round(completeTasks / totalTasks * 100) : 0;

  return <><div className="member-page-heading"><div><span className="eyebrow">YOUR NEXT SMALL STEP</span><h1>Welcome, {member.displayName.split(" ")[0]}.</h1><p>Make room for your curiosity. This is your space to learn and grow.</p></div><a className="button secondary" href="/dashboard/plan">Plan my goal <ArrowUpRight size={17}/></a></div>
    <div className="member-stats"><div><span className="member-stat-icon"><Users size={21}/></span><span><strong>{groupsLoading || groupsError ? "—" : mine.length}</strong><small>My learning groups</small></span></div><div><span className="member-stat-icon"><Route size={21}/></span><span><strong>{planLoading || planError ? "—" : plan ? `${plan.inputs.duration} weeks` : "Your next idea"}</strong><small>{plan ? "In your current roadmap" : "Ready for a little structure"}</small></span></div><div><span className="member-stat-icon"><Check size={21}/></span><span><strong>{planLoading || planError ? "—" : completeTasks}</strong><small>Roadmap steps completed</small></span></div></div>
    <div className="member-overview-grid"><section className="member-feature-card"><span className="eyebrow">YOUR LEARNING ROADMAP</span>{planLoading ? <p role="status">Loading your roadmap…</p> : planError ? <><h2>Let’s pick up your plan.</h2><p role="alert">{planError}</p><a className="button secondary" href="/dashboard/plan">Open planner <ArrowRight size={16}/></a></> : plan ? <><h2>{plan.inputs.goal}</h2><p>{plan.inputs.hours} hours each week. One manageable step at a time.</p><div className="member-roadmap-progress"><span>{completeTasks} of {totalTasks} steps complete</span><strong>{progress}%</strong></div><progress value={completeTasks} max={totalTasks || 1} aria-label="Your roadmap progress"/><a className="button primary" href="/dashboard/plan">Continue my roadmap <ArrowRight size={17}/></a></> : <><h2>Big idea.<br/>A little direction.</h2><p>Start with a goal. Turn it into a week-by-week template you can adjust as you learn.</p><a className="button primary" href="/dashboard/plan">Build my roadmap <ArrowRight size={17}/></a></>}</section>
    <section className="member-discovery-card"><span className="member-round-icon"><Compass size={30}/></span><span className="eyebrow">BETTER, TOGETHER</span><h2>Find your kind<br/>of curious.</h2><p>Explore groups created by fellow learners, or start a small group around an idea you care about.</p><a className="text-button" href="/dashboard/groups">Explore learning groups <ArrowRight size={17}/></a><a className="text-button" href="/dashboard/groups/new"><Plus size={17}/> Start a group</a></section></div>
    <section className="member-overview-groups"><div className="member-section-heading"><div><span className="eyebrow">ROOM TO GROW</span><h2>My groups</h2></div><a href="/dashboard/my-groups" className="text-button">View all <ArrowRight size={17}/></a></div>
      {groupsLoading ? <p className="member-loading-note" role="status">Loading your groups…</p> : groupsError ? <div className="member-empty"><p role="alert">{groupsError}</p><button className="button secondary" onClick={refresh}>Try again</button></div> : mine.length ? <div className="member-groups-grid">{mine.slice(0, 2).map(group => <GroupCard key={group.id} group={group} onChange={updated => setGroups(current => current.map(item => item.id === updated.id ? updated : item))}/>)}</div> : <div className="member-first-group"><span className="member-round-icon"><Users size={24}/></span><div><h3>A shared starting point.</h3><p>You haven’t joined a group yet. Find a goal you’d love to work towards together.</p></div><a className="button secondary" href="/dashboard/groups">Find a group <ArrowRight size={16}/></a></div>}
    </section>
  </>;
}
