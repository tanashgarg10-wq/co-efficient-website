import type { Metadata } from 'next';
import { ArrowUpRight, Users } from 'lucide-react';
import SiteShell from '../components/SiteShell';

export const metadata:Metadata={title:'Learning groups — Co-efficient',description:'Find people with a shared learning goal, or start a group around your own idea.'};

export default function GroupsPage(){
  return <SiteShell active="/groups">
    <section className="section-shell page-feature">
      <div className="page-feature-copy"><span className="eyebrow">LEARNING GROUPS</span><h1>Good company.<br/><em>A shared direction.</em></h1><p>Find people working towards a goal like yours, or start a group around something you’re curious about.</p><div className="page-actions"><a className="button primary" href="/signup">Create free account <ArrowUpRight size={18}/></a><a className="text-link" href="/dashboard/groups">Explore member groups <ArrowUpRight size={17}/></a></div></div>
      <div className="group-illustration" aria-hidden="true"><span className="group-orbit orbit-a"/><span className="group-orbit orbit-b"/><span className="group-orbit orbit-c"/><span className="group-center"><Users size={46} strokeWidth={1.2}/></span><span className="orbit-label label-interest">A shared interest</span><span className="orbit-label label-goal">A little direction</span><span className="orbit-label label-people">Your kind of people</span><span className="group-spark">✳</span></div>
    </section>
    <section className="section-shell feature-notes" aria-label="Learning together"><article><span className="step-index">01 / DISCOVER</span><h2>Find your common ground.</h2><p>Explore groups by interest and choose a goal that feels right for you.</p></article><article><span className="step-index">02 / CREATE</span><h2>Make room for your idea.</h2><p>Start a group with a clear purpose and invite others to learn alongside you.</p></article><article><span className="step-index">03 / CONNECT</span><h2>Build a shared rhythm.</h2><p>Use your group as a place for questions, encouragement, and small next steps.</p></article></section>
  </SiteShell>;
}
