"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Lightbulb, Users } from "lucide-react";
import { MemberRequestError, memberRequest, signInForCurrentPage, type MemberGroup } from "../../member-api";
import { useMember } from "../../MemberShell";

export default function CreateGroupPage() {
  const member = useMember();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) || "").trim();
    setBusy(true); setError("");
    try {
      await memberRequest<{ group: MemberGroup }>("/api/groups", "POST", { title: text("title"), topic: text("topic"), goal: text("goal"), description: text("description"), level: text("level"), capacity: Number(values.get("capacity")), weeklyHours: Number(values.get("weeklyHours")), availability: text("availability") }, member.id);
      window.location.assign("/dashboard/my-groups");
    } catch (caught) {
      if (caught instanceof MemberRequestError && caught.status === 401) { signInForCurrentPage(); return; }
      setError(caught instanceof Error ? caught.message : "Your group could not be created. Please try again."); setBusy(false);
    }
  }
  return <><a className="member-back-link" href="/dashboard/groups"><ArrowLeft size={16}/> Back to groups</a><div className="member-page-heading"><div><span className="eyebrow">MAKE ROOM FOR YOUR IDEA</span><h1>Start something together.</h1><p>Give your group a clear goal and a rhythm that fits your lives.</p></div></div>
    <div className="member-create-layout"><form className="member-create-form" onSubmit={submit}><fieldset disabled={busy} className="member-form-fields">
      <label className="field"><span>Group name</span><input name="title" required maxLength={100} placeholder="e.g. Our first web projects"/></label>
      <label className="field"><span>Shared interest</span><input name="topic" required maxLength={100} list="member-group-topics" placeholder="e.g. Coding, design, or storytelling"/><datalist id="member-group-topics"><option>Coding</option><option>Robotics</option><option>Design</option><option>Entrepreneurship</option><option>Public speaking</option><option>Creative writing</option></datalist></label>
      <label className="field"><span>What will you work towards?</span><textarea name="goal" required maxLength={1000} rows={3} placeholder="A specific, manageable goal you can work on together."/></label>
      <label className="field"><span>A little more about your group <small>Optional</small></span><textarea name="description" maxLength={2000} rows={3} placeholder="Who might enjoy this group? How would you like to learn together?"/></label>
      <div className="form-grid"><label className="field"><span>Experience level</span><select name="level" defaultValue="Beginner"><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>All levels</option></select></label><label className="field"><span>Group size</span><select name="capacity" defaultValue="6">{Array.from({ length: 11 }, (_, index) => index + 2).map(size => <option key={size} value={size}>{size} members</option>)}</select></label></div>
      <div className="form-grid"><label className="field"><span>Hours per week</span><input type="number" name="weeklyHours" required min={1} max={40} step={1} defaultValue={3}/></label><label className="field"><span>When will you meet?</span><input name="availability" required maxLength={500} placeholder="Sundays at 5pm, India time"/></label></div>
      <p className="member-note">Group details are visible to other signed-in members. Keep phone numbers and other personal contact information out of the description.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <button type="submit" className="button primary">{busy ? "Creating your group…" : "Create learning group"}<ArrowRight size={17}/></button>
    </fieldset></form><aside className="member-create-aside"><span className="member-round-icon"><Lightbulb size={28}/></span><h2>A good beginning is simple.</h2><div><strong>Choose a small, clear goal.</strong><p>Something you can make, practise, or understand together.</p></div><div><strong>Be honest about the pace.</strong><p>A realistic weekly commitment helps everyone show up.</p></div><div><strong>Leave room for questions.</strong><p>No one has to have every answer to contribute.</p></div><span className="member-aside-signoff"><Users size={19}/> A shared goal. Different perspectives.</span></aside></div>
  </>;
}
