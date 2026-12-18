"use client";

import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { siteContent } from '../content';

export type SiteShellProps = {children:ReactNode;active?:string;accountNav?:ReactNode};

export default function SiteShell({children,active,accountNav}:SiteShellProps){
  const [menuOpen,setMenuOpen]=useState(false);
  const [hasAccountSession,setHasAccountSession]=useState(false);
  useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setMenuOpen(false);};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[]);
  useEffect(()=>{
    if(accountNav!==undefined)return;
    const controller=new AbortController();
    fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store',signal:controller.signal})
      .then(response=>response.ok?response.json() as Promise<{user?:unknown}>:null)
      .then(data=>{if(!controller.signal.aborted)setHasAccountSession(Boolean(data?.user));})
      .catch(()=>{});
    return()=>controller.abort();
  },[accountNav]);
  const accountLinks=accountNav??(hasAccountSession?<a className="button header-create" href="/dashboard">My dashboard</a>:<><a className="header-signin" href="/login">Sign in</a><a className="button header-create" href="/signup">Join us</a></>);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><div className="site-header-inner">
      <a className="brand" href="/" aria-label="Co-efficient home"><span className="brand-wordmark">Co-Efficient</span></a>
      <nav className={`site-nav${menuOpen?' is-open':''}`} id="site-navigation" aria-label="Main navigation">
        <div className="site-nav-links">{siteContent.navigation.map(link=><a key={link.href} href={link.href} aria-current={active===link.href?'page':undefined} onClick={()=>setMenuOpen(false)}>{link.label}</a>)}</div>
        <div className="mobile-account-nav">{accountLinks}</div>
      </nav>
      <div className="desktop-account-nav">{accountLinks}</div>
      <button className="site-menu-toggle" type="button" aria-label={menuOpen?'Close navigation':'Open navigation'} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={()=>setMenuOpen(open=>!open)}>{menuOpen?<X size={22}/>:<Menu size={22}/>}</button>
    </div></header>
    <main id="main" className="site-main">{children}</main>
    <footer className="site-footer"><div className="section-shell">
      <div className="footer-top"><div><a className="brand" href="/" aria-label="Co-efficient home"><span className="brand-wordmark">Co-Efficient</span></a><p>A little further, together.</p></div><nav aria-label="Footer navigation"><a href="/aim">Our story</a><a href="/team">Our team</a><a href="/groups">Learning groups</a><a href="/contact">Contact</a><a href="/plan">Plan your goal</a><a href="/join">Community registration</a></nav></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Co-efficient</span><a href="/privacy">Privacy</a><a href={hasAccountSession?'/dashboard':'/login'}>{hasAccountSession?'My dashboard':'Member sign in'}</a></div>
    </div></footer>
  </>;
}
