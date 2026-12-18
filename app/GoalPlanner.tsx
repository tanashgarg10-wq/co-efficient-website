"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowRight, CalendarDays, Check, ChevronDown, CircleCheck, Flag, Lightbulb, MessageCircle, Route, Save, Sparkles } from "lucide-react";
import { makeDemoRoadmap } from "./content";
import { MemberRequestError, memberRequest, signInForCurrentPage } from "./dashboard/member-api";
import { useMember } from "./dashboard/MemberShell";

type PlannerInputs = { goal: string; level: string; duration: number; hours: number; mode: string };
type PlanWeek = { title: string; milestone: string; tasks: string[]; discussion: string; checkpoint: string; outcome?: string };
type SavedPlan = { inputs: PlannerInputs; weeks: PlanWeek[]; checked: string[] };
const startingInputs: PlannerInputs = { goal: "Build my first personal website", level: "Beginner", duration: 4, hours: 3, mode: "group" };

export default function GoalPlanner() {
  const member = useMember();
  const [inputs, setInputs] = useState<PlannerInputs>(startingInputs);
  const [schedule, setSchedule] = useState("duration");
  const [targetDate, setTargetDate] = useState("");
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [formError, setFormError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadStatus, setLoadStatus] = useState("");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const goalInput = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const planRevision = useRef(0);

  useEffect(() => {
    let active = true;
    const revision = planRevision.current;
    setLoadState("loading");
    setLoadStatus("Loading your saved roadmap…");
    memberRequest<{ plan: SavedPlan | null }>("/api/roadmap", "GET", undefined, member.id).then(payload => {
      if (!active || revision !== planRevision.current) return;
      const saved = payload.plan;
      if (saved !== null && (!saved?.inputs || !Array.isArray(saved.weeks) || !Array.isArray(saved.checked))) throw new Error("Your saved roadmap could not be loaded. Please try again.");
      if (saved) {
        setPlan(saved);
        setInputs(saved.inputs);
        setIsSaved(true);
        setLoadStatus("Your saved roadmap is ready to continue.");
      } else setLoadStatus("");
      setLoadState("ready");
    }).catch((error: unknown) => {
      if (!active || revision !== planRevision.current) return;
      if (error instanceof MemberRequestError && error.status === 401) { signInForCurrentPage(); return; }
      setLoadState("error");
      setLoadStatus(error instanceof Error ? error.message : "Your saved roadmap could not be loaded. Please try again.");
    });
    return () => { active = false; };
  }, [loadAttempt, member.id]);

  const change = (key: keyof PlannerInputs, value: string | number) => {
    if (loadState !== "ready") return;
    planRevision.current += 1;
    setInputs(current => ({ ...current, [key]: value }));
    setFormError("");
  };

  const generate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loadState !== "ready") return;
    let duration = Number(inputs.duration);
    if (schedule === "date") {
      const today = new Date();
      const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
      const targetDay = Date.parse(`${targetDate}T00:00:00Z`);
      const daysUntilTarget = (targetDay - todayDay) / (24 * 60 * 60 * 1000);
      duration = Math.ceil(daysUntilTarget / 7);
      if (!targetDate || !Number.isFinite(daysUntilTarget) || daysUntilTarget < 14 || daysUntilTarget > 84) {
        setFormError("Choose a target date between 2 and 12 weeks from today for this roadmap.");
        return;
      }
    }
    const clean = { ...inputs, goal: inputs.goal.trim(), duration, hours: Number(inputs.hours) };
    if (clean.goal.length < 8 || clean.goal.length > 200) {
      setFormError("Describe your goal in 8–200 characters so your plan has a clear focus.");
      goalInput.current?.focus();
      return;
    }
    if (!Number.isFinite(clean.hours) || clean.hours < 0.5 || clean.hours > 20 || duration < 2 || duration > 12) {
      setFormError("Choose 2–12 weeks and between 0.5 and 20 hours per week.");
      return;
    }
    const demo = makeDemoRoadmap(clean);
    planRevision.current += 1;
    setInputs(clean);
    setPlan({ inputs: clean, weeks: demo.weeks, checked: [] });
    setSaveStatus("");
    setLoadStatus("");
    setFormError("");
    setIsSaved(false);
    window.setTimeout(() => resultRef.current?.focus({ preventScroll: true }), 50);
  };

  const toggleTask = (id: string) => {
    if (loadState !== "ready") return;
    planRevision.current += 1;
    setPlan(current => current ? { ...current, checked: current.checked.includes(id) ? current.checked.filter(task => task !== id) : [...current.checked, id] } : current);
    setIsSaved(false);
    setSaveStatus("");
  };

  const save = async () => {
    if (!plan || saving || loadState !== "ready") return;
    const savedRevision = planRevision.current;
    setSaving(true);
    setSaveStatus("");
    try {
      await memberRequest("/api/roadmap", "PUT", plan, member.id);
      const unchanged = savedRevision === planRevision.current;
      setIsSaved(unchanged);
      setSaveStatus(unchanged ? "Roadmap and progress saved to your account." : "The earlier version was saved. Save again to keep your latest changes.");
    } catch (error) {
      if (error instanceof MemberRequestError && error.status === 401) { signInForCurrentPage(); return; }
      setSaveStatus(error instanceof Error ? error.message : "Your roadmap was not saved. Please try again.");
    } finally { setSaving(false); }
  };

  const taskCount = plan?.weeks.reduce((count, week) => count + week.tasks.length, 0) || 0;
  const progress = taskCount ? Math.round((plan!.checked.length / taskCount) * 100) : 0;
  const budget = plan ? makeDemoRoadmap(plan.inputs) : null;

  return (
    <div className="goal-planner">
      <div className="planner-topline"><span className="planner-demo-badge"><Sparkles size={13} aria-hidden="true" /> Guided planning template</span><span>A little structure. A lot of possibility.</span></div>
      <div className="planner-grid">
        <form className="planner-form" onSubmit={generate}>
          <div className="planner-form-heading"><span className="planner-icon"><Route size={22} aria-hidden="true" /></span><div><h3>Start with a goal.</h3><p>We’ll help you break it into small steps.</p></div></div>
          <fieldset disabled={loadState !== "ready"} className="member-planner-fields">
          <label className="field" htmlFor="planner-goal">What would you like to learn or achieve?<textarea ref={goalInput} id="planner-goal" name="goal" rows={2} required minLength={8} maxLength={200} value={inputs.goal} onChange={event => change("goal", event.target.value)} placeholder="e.g. Build my first personal website" /></label>
          <label className="field" htmlFor="planner-level">Where are you starting?<select id="planner-level" value={inputs.level} onChange={event => change("level", event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <fieldset className="planner-schedule"><legend>Your timeline</legend><div className="planner-segmented"><label><input type="radio" name="planner-schedule" checked={schedule === "duration"} onChange={() => { planRevision.current += 1; setSchedule("duration"); setFormError(""); }} /><span>Choose a duration</span></label><label><input type="radio" name="planner-schedule" checked={schedule === "date"} onChange={() => { planRevision.current += 1; setSchedule("date"); setFormError(""); }} /><span>Set a target date</span></label></div></fieldset>
          <div className="planner-input-pair">
            {schedule === "duration" ? <label className="field" htmlFor="planner-weeks">Number of weeks<select id="planner-weeks" value={inputs.duration} onChange={event => change("duration", Number(event.target.value))}>{Array.from({ length: 11 }, (_, i) => i + 2).map(week => <option key={week} value={week}>{week} weeks</option>)}</select></label> : <label className="field" htmlFor="planner-date">Target date<input id="planner-date" type="date" value={targetDate} required onChange={event => { planRevision.current += 1; setTargetDate(event.target.value); setFormError(""); }} /></label>}
            <label className="field" htmlFor="planner-hours">Hours per week<input id="planner-hours" type="number" min="0.5" max="20" step="0.5" required value={inputs.hours} onChange={event => change("hours", event.target.value === "" ? "" : Number(event.target.value))} /></label>
          </div>
          <label className="field" htmlFor="planner-mode">How will you be learning?<select id="planner-mode" value={inputs.mode} onChange={event => change("mode", event.target.value)}><option value="group">Together with a group</option><option value="alone">On my own, for now</option></select></label>
          {formError && <p className="error" role="alert">{formError}</p>}
          <button type="submit" className="button primary planner-create">{plan ? "Update roadmap" : "Build my roadmap"}<ArrowRight size={17} aria-hidden="true" /></button>
          <p className="planner-fineprint">This uses a guided planning template. Adjust the scope and pace to suit you. Creating a new plan resets its task progress.</p>
          </fieldset>
        </form>
        <div className="planner-results" ref={resultRef} tabIndex={-1} aria-label="Learning roadmap">
          {loadStatus && <p className={loadState === "error" ? "planner-status planner-save-error" : "planner-status"} role={loadState === "error" ? "alert" : "status"}>{loadStatus}</p>}
          {loadState === "error" && <button type="button" className="button secondary" onClick={() => setLoadAttempt(value => value + 1)}>Try loading again</button>}
          {!plan ? <div className="planner-empty"><div className="planner-path-graphic" aria-hidden="true"><span><Flag size={23} /></span><i /><span><MessageCircle size={23} /></span><i /><span><CircleCheck size={23} /></span></div><span className="eyebrow">YOUR NEXT CHAPTER</span><h3>Big goals.<br />Small, steady steps.</h3><p>Turn an idea into a week-by-week roadmap, with time to practise, share, and find your rhythm.</p><div className="planner-preview-step"><span>01</span><div><strong>Find your starting point</strong><small>Set your scope. Make your first small thing.</small></div><Check size={17} aria-hidden="true" /></div><div className="planner-preview-step"><span>02</span><div><strong>Build, reflect, repeat</strong><small>Practise together and adjust as you learn.</small></div><ArrowDown size={17} aria-hidden="true" /></div><span className="planner-preview-label">Illustrative steps · your roadmap appears here</span></div> : <>
            <div className="planner-result-heading"><div><span className="eyebrow">YOUR ROADMAP</span><h3>{plan.inputs.goal}</h3></div><button type="button" className="planner-revise" onClick={() => { goalInput.current?.focus(); goalInput.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Revise inputs</button></div>
            <div className="planner-summary"><span><CalendarDays size={14} aria-hidden="true" />{plan.inputs.duration} weeks</span><span>{plan.inputs.hours} hrs / week</span><span>{plan.inputs.mode === "group" ? "Learning together" : "Learning solo"}</span></div>
            <p className="planner-template-note"><Lightbulb size={16} aria-hidden="true" /><span>These template steps are a starting point. Adapt them to your goal. {budget?.timeBudget} {budget?.caution}</span></p>
            <div className="planner-progress-label"><strong>Your progress</strong><span>{plan.checked.length} of {taskCount} tasks · {progress}%</span></div><progress className="planner-progress" value={progress} max="100" aria-label="Roadmap progress">{progress}%</progress>
            <div className="planner-timeline">{plan.weeks.map((week, weekIndex) => {
              const complete = week.tasks.every((_, taskIndex) => plan.checked.includes(`${weekIndex}-${taskIndex}`));
              return <details className="planner-week" key={`${plan.inputs.goal}-${plan.inputs.duration}-${weekIndex}`} open={weekIndex === 0 ? true : undefined}><summary><span className={`planner-week-number${complete ? " complete" : ""}`}>{complete ? <Check size={15} aria-hidden="true" /> : String(weekIndex + 1).padStart(2, "0")}</span><span><small>WEEK {weekIndex + 1}</small><strong>{week.title}</strong></span><ChevronDown size={17} className="planner-chevron" aria-hidden="true" /></summary><div className="planner-week-content"><p className="planner-milestone"><Flag size={14} aria-hidden="true" /><span><strong>Weekly outcome</strong>{week.outcome || week.milestone}</span></p><ul className="planner-task-list">{week.tasks.map((task, taskIndex) => <li key={taskIndex}><label><input type="checkbox" checked={plan.checked.includes(`${weekIndex}-${taskIndex}`)} onChange={() => toggleTask(`${weekIndex}-${taskIndex}`)} /><span>{task}</span></label></li>)}</ul><div className="planner-discussion"><MessageCircle size={15} aria-hidden="true" /><div><strong>{plan.inputs.mode === "group" ? "Bring to your peer check-in" : "A prompt for reflection"}</strong><p>{week.discussion}</p></div></div><p className="planner-checkpoint"><strong>Pause & adjust:</strong> {week.checkpoint}</p></div></details>;
            })}</div>
            <div className="planner-save-row"><p>{isSaved ? "Saved privately to your account." : "Save these steps and checkmarks to continue when you return."}</p><button type="button" className="button secondary" disabled={saving || isSaved} onClick={save}>{isSaved ? <Check size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{saving ? "Saving…" : isSaved ? "Saved" : "Save roadmap"}</button></div>
            {saveStatus && <p className={isSaved ? "planner-status" : "planner-status planner-save-error"} role="status">{saveStatus}</p>}
          </>}
        </div>
      </div>
    </div>
  );
}

