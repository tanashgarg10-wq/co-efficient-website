"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Clock3, Plus, Search, Users } from "lucide-react";
import { MemberRequestError, memberRequest, signInForCurrentPage, type MemberGroup } from "./member-api";
import { useMember } from "./MemberShell";

export function useGroups() {
  const member = useMember();
  const [groups, setGroups] = useState<MemberGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    memberRequest<{ groups: MemberGroup[] }>("/api/groups", "GET", undefined, member.id).then(result => { if (active) setGroups(result.groups); }).catch(caught => {
      if (!active) return;
      if (caught instanceof MemberRequestError && caught.status === 401) { signInForCurrentPage(); return; }
      setError(caught instanceof Error ? caught.message : "Groups could not be loaded.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision, member.id]);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  return { groups, setGroups, loading, error, refresh };
}

export function GroupCard({ group, onChange, onDelete, allowLeave = false }: { group: MemberGroup; onChange?: (group: MemberGroup) => void; onDelete?: (id: string) => void; allowLeave?: boolean }) {
  const member = useMember();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const full = group.memberCount >= group.capacity;
  async function membership() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await memberRequest<{ group: MemberGroup }>(`/api/groups/${encodeURIComponent(group.id)}/members`, group.isMember ? "DELETE" : "POST", {}, member.id);
      onChange?.(result.group);
    } catch (caught) {
      if (caught instanceof MemberRequestError && caught.status === 401) { signInForCurrentPage(); return; }
      setError(caught instanceof Error ? caught.message : "Your membership could not be updated.");
    } finally { setBusy(false); }
  }
  async function deleteGroup() {
    if (busy || !window.confirm(`Delete “${group.title}”? The group and its memberships will be removed. Your personal roadmap will stay.`)) return;
    setBusy(true); setError("");
    try { await memberRequest(`/api/groups/${encodeURIComponent(group.id)}`, "DELETE", {}, member.id); onDelete?.(group.id); }
    catch (caught) {
      if (caught instanceof MemberRequestError && caught.status === 401) { signInForCurrentPage(); return; }
      setError(caught instanceof Error ? caught.message : "Your group could not be deleted.");
    } finally { setBusy(false); }
  }
  return <article className="member-group-card"><div className="member-group-top"><span className="tag">{group.topic}</span>{group.isOwner ? <span className="member-group-status">Created by you</span> : group.isMember ? <span className="member-group-status"><Check size={14}/> Joined</span> : null}</div><h3>{group.title}</h3><p className="member-group-goal">{group.goal}</p>{group.description && <p className="member-group-description">{group.description}</p>}
    <div className="member-group-facts"><span><Users size={15}/>{group.memberCount} of {group.capacity} members</span><span><Clock3 size={15}/>{group.weeklyHours} {group.weeklyHours === 1 ? "hour" : "hours"}/week</span><span>{group.level}</span></div>
    <div className="member-group-schedule"><small>WHEN WE’LL LEARN</small><p>{group.availability}</p></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="member-group-action">{group.isOwner ? <div className="member-owner-actions"><span className="member-owned-note"><Check size={16}/> You’re this group’s organiser</span>{allowLeave && onDelete && <button className="member-delete-group" onClick={deleteGroup} disabled={busy}>{busy ? "Deleting…" : "Delete group"}</button>}</div> : group.isMember && !allowLeave ? <a className="text-button" href="/dashboard/my-groups">View my groups <ArrowRight size={16}/></a> : <button className={`button ${group.isMember ? "secondary" : "primary"}`} disabled={busy || (!group.isMember && full)} onClick={membership}>{busy ? "Updating…" : group.isMember ? "Leave group" : full ? "Group is full" : "Join this group"}{!group.isMember && !full && <ArrowRight size={16}/>}</button>}</div>
  </article>;
}

export default function Groups({ mine = false }: { mine?: boolean }) {
  const { groups, setGroups, loading, error, refresh } = useGroups();
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const relevant = mine ? groups.filter(group => group.isMember) : groups;
  const topics = useMemo(() => [...new Set(groups.map(group => group.topic))].sort(), [groups]);
  const filtered = relevant.filter(group => (!topic || group.topic === topic) && `${group.title} ${group.topic} ${group.goal}`.toLowerCase().includes(search.toLowerCase()));
  return <><div className="member-page-heading"><div><span className="eyebrow">{mine ? "YOUR PEOPLE, YOUR PACE" : "FIND YOUR PEOPLE"}</span><h1>{mine ? "My learning groups" : "A shared way forward."}</h1><p>{mine ? "The groups you’ve joined and the ideas you’re building together." : "Find a group with a goal you care about, or make space for a new idea."}</p></div><a className="button primary" href="/dashboard/groups/new"><Plus size={17}/> Create a group</a></div>
    <div className="member-group-filters"><label className="member-search"><Search size={17}/><span className="sr-only">Search learning groups</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search a topic or goal…" type="search"/></label><label><span className="sr-only">Filter by interest</span><select value={topic} onChange={event => setTopic(event.target.value)}><option value="">All interests</option>{topics.map(value => <option key={value}>{value}</option>)}</select></label></div>
    {loading ? <p className="member-loading-note" role="status">Finding your groups…</p> : error ? <div className="member-empty"><p role="alert">{error}</p><button className="button secondary" onClick={refresh}>Try again</button></div> : filtered.length ? <><p className="member-results-count" role="status">{filtered.length} {filtered.length === 1 ? "group" : "groups"}{mine ? " you’re part of" : " to explore"}</p><div className="member-groups-grid">{filtered.map(group => <GroupCard key={group.id} group={group} allowLeave={mine} onChange={updated => setGroups(current => current.map(item => item.id === updated.id ? updated : item))} onDelete={id => setGroups(current => current.filter(item => item.id !== id))}/>)}</div></> : <div className="member-empty"><span className="member-round-icon"><Users size={27}/></span><h2>{search || topic ? "Nothing matches just yet." : mine ? "Your people are out there." : "Be the first to start something."}</h2><p>{search || topic ? "Try another topic or a broader search." : mine ? "Join a group around a shared interest, or bring your own idea." : "Create a learning group and give fellow curious minds a starting point."}</p>{search || topic ? <button className="button secondary" onClick={() => { setSearch(""); setTopic(""); }}>Clear filters</button> : <a className="button primary" href={mine ? "/dashboard/groups" : "/dashboard/groups/new"}>{mine ? "Browse groups" : "Create a group"}<ArrowRight size={17}/></a>}</div>}
  </>;
}
