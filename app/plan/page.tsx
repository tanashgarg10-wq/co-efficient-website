import type { Metadata } from 'next';
import { ArrowUpRight, Check, Flag } from 'lucide-react';
import SiteShell from '../components/SiteShell';

export const metadata:Metadata={title:'Plan your goal — Co-efficient',description:'Give your learning goal a practical weekly rhythm. Create and save a roadmap in your member account.'};

export default function PlanPage(){
  return <SiteShell active="/plan">
    <section className="section-shell page-feature">
      <div className="page-feature-copy"><span className="eyebrow">PLAN YOUR GOAL</span><h1>A big idea.<br/><em>A doable next step.</em></h1><p>Turn what you want to learn into a weekly roadmap. Save your plan and come back to your progress.</p><div className="page-actions"><a className="button primary" href="/signup">Create free account <ArrowUpRight size={18}/></a><a className="text-link" href="/dashboard/plan">Open your planner <ArrowUpRight size={17}/></a></div></div>
      <div className="roadmap-illustration"><div className="roadmap-preview-heading"><span className="eyebrow">AN EXAMPLE ROADMAP</span><Flag size={24} strokeWidth={1.4}/></div><h2>One goal.<br/><em>A week at a time.</em></h2><ol><li><span><Check size={15}/></span><div><small>WEEK 01</small><strong>Find your starting point.</strong></div></li><li><span>02</span><div><small>WEEK 02</small><strong>Make time to practise.</strong></div></li><li><span>03</span><div><small>WEEK 03</small><strong>Reflect and keep moving.</strong></div></li></ol></div>
    </section>
    <section className="section-shell planner-introduction"><span className="eyebrow">STRUCTURE THAT FITS YOUR LIFE</span><h2>Choose your pace.<br/><em>Make it your own.</em></h2><p>Your planner uses a practical template built around your goal, available time, and experience. Adjust the steps as you learn.</p></section>
  </SiteShell>;
}
