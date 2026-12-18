import SiteShell from '../components/SiteShell';
import { JoinForm } from '../components/CommunityForms';

export const metadata = { title: 'Join the community — Co-efficient' };
export default function JoinPage() {
  return <SiteShell><section className="section-shell community-join-layout">
    <div className="community-join-intro"><span className="eyebrow">THE WHATSAPP COMMUNITY</span><h1>Your people.<br/><em>One hello away.</em></h1><p>Share a little about yourself, then join the conversation on WhatsApp.</p><div className="community-account-note"><strong>Looking for your learning space?</strong><p>Create a free account to start groups and save your roadmaps.</p><a href="/signup" className="text-link">Create a free account ↗</a></div></div>
    <div className="community-form-panel"><h2>Let’s get to know you.</h2><JoinForm/></div>
  </section></SiteShell>;
}
