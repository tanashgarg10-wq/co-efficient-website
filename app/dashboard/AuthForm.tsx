"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, Copy, Download, KeyRound, Route, Users } from "lucide-react";
import SiteShell from "../components/SiteShell";
import { dashboardDestination, memberRequest, type Member } from "./member-api";

type Mode = "signup" | "login" | "recover";
const labels = {
  signup: { eyebrow: "YOUR NEXT CHAPTER", title: "A place to grow, together.", description: "Create your free account to find learning groups, make a plan, and keep your progress in one place.", form: "Create your account", button: "Create free account" },
  login: { eyebrow: "WELCOME BACK", title: "Pick up where you left off.", description: "Your groups, your roadmap, and your next small step are waiting for you.", form: "Sign in to Co-efficient", button: "Sign in" },
  recover: { eyebrow: "LET’S GET YOU BACK IN", title: "A fresh start. The same account.", description: "Use the recovery code you saved when you created your account to choose a new password.", form: "Recover your account", button: "Reset password" },
};

export default function AuthForm({ mode }: { mode: Mode }) {
  const copy = labels[mode];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recovery, setRecovery] = useState<{ code: string; user: Member } | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    if (!recovery || acknowledged) return;
    const remind = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", remind);
    return () => window.removeEventListener("beforeunload", remind);
  }, [recovery, acknowledged]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const username = String(values.get("username") || "").trim().toLowerCase();
    const password = String(values.get("password") || "");
    setError("");
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) { setError("Use 3–30 letters, numbers, dots, underscores, or hyphens for your username."); return; }
    if (mode !== "login" && password !== String(values.get("confirmPassword") || "")) { setError("The passwords don’t match. Please enter them again."); return; }
    setBusy(true);
    try {
      const body = mode === "signup" ? { username, displayName: String(values.get("displayName") || "").trim(), password }
        : mode === "recover" ? { username, recoveryCode: String(values.get("recoveryCode") || "").trim(), newPassword: password }
        : { username, password };
      const result = await memberRequest<{ user: Member; recoveryCode?: string }>(`/api/auth/${mode}`, "POST", body);
      form.reset();
      if (mode === "login") { window.location.assign(dashboardDestination()); return; }
      if (!result.recoveryCode) throw new Error("Your account was updated, but the recovery code could not be displayed. Please try signing in.");
      setRecovery({ code: result.recoveryCode, user: result.user });
      setAcknowledged(false);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again in a moment."); }
    finally { setBusy(false); }
  }

  async function copyCode() {
    if (!recovery) return;
    try { await navigator.clipboard.writeText(recovery.code); setCopyStatus("Recovery code copied."); }
    catch { setCopyStatus("Select the code above and copy it, or download a copy."); }
  }

  function downloadCode() {
    if (!recovery) return;
    const text = `Co-efficient account recovery\n\nUsername: ${recovery.user.username}\nRecovery code: ${recovery.code}\n\nKeep this file somewhere private. Use the code at https://co-efficient.site/recover if you forget your password. A password reset replaces this code with a new one.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "co-efficient-recovery-code.txt";
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setCopyStatus("Recovery code downloaded. Keep the file somewhere private.");
  }

  return <SiteShell active={mode === "signup" ? "/signup" : "/login"}>
    <section className="member-auth section-shell">
      <div className="member-auth-intro"><span className="eyebrow">{copy.eyebrow}</span><h1>{copy.title}</h1><p>{copy.description}</p>
        <div className="member-auth-benefits"><span><Users size={19}/> Find your learning people</span><span><Route size={19}/> Give your goals a direction</span><span><Check size={19}/> Keep making small steps</span></div>
        <span className="member-auth-note">Curiosity is all you need to begin.</span>
      </div>
      <div className="member-auth-card">
        {recovery ? <div className="member-recovery-result"><span className="member-round-icon"><KeyRound size={25}/></span><span className="eyebrow">{mode === "recover" ? "PASSWORD UPDATED" : "YOUR ACCOUNT IS READY"}</span><h2>Keep your recovery code.</h2><p>This code is shown once. Save it somewhere private so you can recover <strong>@{recovery.user.username}</strong> if you forget your password.</p>
          <code className="member-recovery-code">{recovery.code}</code><div className="member-inline-actions"><button type="button" className="button secondary" onClick={copyCode}><Copy size={16}/> Copy code</button><button type="button" className="button secondary" onClick={downloadCode}><Download size={16}/> Download</button></div>
          {copyStatus && <p className="member-note" role="status">{copyStatus}</p>}
          <label className="member-checkbox"><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)}/><span>I’ve saved my recovery code somewhere safe.</span></label>
          <button className="button primary member-full-button" disabled={!acknowledged} onClick={() => window.location.assign(dashboardDestination())}>Go to my dashboard <ArrowRight size={17}/></button>
        </div> : <><h2>{copy.form}</h2><p className="member-form-intro">{mode === "signup" ? "Free to join. Make it your own." : mode === "login" ? "Use your Co-efficient username and password." : "Your recovery code replaces a forgotten password."}</p>
          <form onSubmit={submit}><fieldset disabled={busy} className="member-form-fields">
            {mode === "signup" && <label className="field"><span>Your name</span><input name="displayName" autoComplete="name" required minLength={1} maxLength={100} placeholder="What should we call you?"/></label>}
            <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={30} placeholder="your_username"/>{mode === "signup" && <small>3–30 letters, numbers, dots, underscores, or hyphens.</small>}</label>
            {mode === "recover" && <label className="field"><span>Recovery code</span><input name="recoveryCode" required maxLength={128} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Your saved recovery code"/></label>}
            <label className="field"><span>{mode === "recover" ? "New password" : "Password"}</span><input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 12} maxLength={128}/>{mode !== "login" && <small>Use at least 12 characters.</small>}</label>
            {mode !== "login" && <label className="field"><span>Confirm password</span><input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>}
            {error && <p className="notice error" role="alert">{error}</p>}
            <button className="button primary member-full-button" type="submit">{busy ? "One moment…" : copy.button}<ArrowRight size={17}/></button>
          </fieldset></form>
          {mode === "login" && <a className="member-forgot" href="/recover">Forgot your password?</a>}
          <p className="member-auth-switch">{mode === "signup" ? <>Already have an account? <a href="/login">Sign in</a></> : <>New to Co-efficient? <a href="/signup">Create a free account</a></>}</p>
          {mode === "recover" && <a className="member-forgot" href="/login">Back to sign in</a>}
          <p className="member-auth-switch"><a href="/privacy">Privacy details</a></p>
        </>}
      </div>
    </section>
  </SiteShell>;
}
