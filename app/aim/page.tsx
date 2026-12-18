import type { Metadata } from 'next';
import { ArrowUpRight } from 'lucide-react';
import SiteShell from '../components/SiteShell';

export const metadata:Metadata={title:'Our aim — Co-efficient',description:'A community built around shared curiosity, small steps, and helping each other learn.'};

export default function AimPage(){
  return <SiteShell active="/aim">
    <section className="section-shell page-intro aim-intro"><span className="eyebrow">OUR AIM</span><h1>Learning is personal.<br/><em>Progress can be shared.</em></h1><p>We’re making learning more collaborative, approachable, and easier to keep coming back to.</p></section>
    <section className="section-shell aim-story">
      <div className="aim-statement"><span className="statement-mark" aria-hidden="true">✳</span><p>You don’t need<br/>all the answers.<br/><em>Just a starting point.</em></p></div>
      <div className="principles"><article><span>01</span><div><h2>Start with common ground.</h2><p>A shared interest is enough to begin. Bring a question, a skill, or an idea you want to explore.</p></div></article><article><span>02</span><div><h2>Make space for each other.</h2><p>Offer a fresh perspective. Ask for a hand. Learning grows when people feel welcome to contribute.</p></div></article><article><span>03</span><div><h2>Keep the next step small.</h2><p>A clear goal and a steady rhythm make progress feel possible, one week at a time.</p></div></article></div>
    </section>
    <section className="section-shell page-closing"><h2>A little further.<br/><em>Together.</em></h2><a className="button primary" href="/signup">Create free account <ArrowUpRight size={18}/></a></section>
  </SiteShell>;
}
