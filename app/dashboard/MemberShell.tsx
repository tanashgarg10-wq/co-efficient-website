"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Compass, LayoutDashboard, LogOut, Plus, Route, Users } from "lucide-react";
import { memberRequest, signInForCurrentPage, type Member } from "./member-api";

const MemberContext = createContext<Member | null>(null);
export function useMember() {
  const member = useContext(MemberContext);
  if (!member) throw new Error("The member dashboard is not ready.");
  return member;
}

const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/my-groups", label: "My groups", icon: Users },
  { href: "/dashboard/groups", label: "Browse groups", icon: Compass },
  { href: "/dashboard/groups/new", label: "Create a group", icon: Plus },
  { href: "/dashboard/plan", label: "Plan my goal", icon: Route },
];

export default function MemberShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    let active = true;
    memberRequest<{ user: Member | null }>("/api/auth/me").then(result => {
      if (!active) return;
      if (!result.user) { signInForCurrentPage(); return; }
      setMember(result.user); setLoading(false);
    }).catch(() => { if (active) { setError("Your dashboard could not be opened. Please try again."); setLoading(false); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!member) return;
    let active = true;
    let checking = false;
    const memberId = member.id;
    const verifySession = async () => {
      if (checking || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const result = await memberRequest<{ user: Member | null }>("/api/auth/me");
        if (!active) return;
        if (!result.user) { setMember(null); setLoading(true); signInForCurrentPage(); }
        else if (result.user.id !== memberId) { setMember(null); setLoading(true); window.location.reload(); }
      } catch {
        if (active) setError("Your session could not be checked. Reconnect and refresh before continuing.");
      } finally { checking = false; }
    };
    window.addEventListener("focus", verifySession);
    document.addEventListener("visibilitychange", verifySession);
    return () => { active = false; window.removeEventListener("focus", verifySession); document.removeEventListener("visibilitychange", verifySession); };
  }, [member?.id]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true); setError("");
    try { await memberRequest("/api/auth/logout", "POST", {}, member?.id); window.location.replace("/login"); }
    catch { setError("You could not be signed out. Please try again."); setLoggingOut(false); }
  }

  if (loading || !member) return <div className="member-loading"><a className="brand" href="/"><span className="brand-wordmark">Co-Efficient</span></a><p role="status">{loading ? "Opening your dashboard…" : error}</p>{!loading && <button className="button secondary" onClick={() => window.location.reload()}>Try again</button>}</div>;
  return <MemberContext.Provider value={member}><div className="member-app">
    <a className="skip-link" href="#member-main">Skip to dashboard</a>
    <header className="member-header"><a className="brand" href="/"><span className="brand-wordmark">Co-Efficient</span></a><span className="member-header-label">YOUR LEARNING SPACE</span><a className="member-site-link" href="/">Explore the website <ArrowUpRight size={16}/></a></header>
    <div className="member-layout"><aside className="member-sidebar"><div className="member-profile"><span className="member-avatar" aria-hidden="true">{member.displayName.slice(0, 1).toUpperCase()}</span><div><strong>{member.displayName}</strong><small>@{member.username}</small></div></div>
      <nav aria-label="Dashboard navigation">{links.map(link => { const Icon = link.icon; const selected = pathname === link.href; return <a href={link.href} key={link.href} className={selected ? "is-current" : ""} aria-current={selected ? "page" : undefined}><Icon size={18}/>{link.label}</a>; })}</nav>
      <div className="member-sidebar-bottom"><p>A little progress.<br/>A little further, together.</p><button onClick={logout} disabled={loggingOut}><LogOut size={17}/>{loggingOut ? "Signing out…" : "Sign out"}</button></div>
    </aside><main id="member-main" className="member-main">{error && <p className="notice error" role="alert">{error}</p>}{children}</main></div>
    <footer className="member-footer">Co-efficient · Made for curious minds.</footer>
  </div></MemberContext.Provider>;
}
