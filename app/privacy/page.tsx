import SiteShell from '../components/SiteShell';

export const metadata = { title: 'Your information — Co-efficient' };
export default function PrivacyPage() {
  return <SiteShell><section className="section-shell community-privacy"><span className="eyebrow">YOUR INFORMATION</span><h1>A little clarity.</h1>
    <h2>Community registration</h2><p>We store the contact details and learning preferences you submit in the website’s database and a restricted spreadsheet accessible to the Co-efficient team. We use them to manage community registration and respond to enquiries. They are not published on the website.</p>
    <h2>Your free account</h2><p>Your username, display name, memberships and saved roadmap are stored in the website’s database. Passwords and recovery codes are stored as one-way hashes, never in the registration spreadsheet. Your display name and the groups you create can be visible to other signed-in members. Do not put private contact information in a group’s description.</p>
    <h2>Cookies and recovery</h2><p>Essential cookies keep you signed in and remember successful community submissions. Keep your recovery code somewhere safe: there is no email-based password reset.</p>
    <h2>Joining WhatsApp</h2><p>The invitation opens WhatsApp, where you decide whether to join. WhatsApp’s own privacy settings and policies apply, including visibility of your profile or number to other participants.</p>
    <h2>Questions or removal requests</h2><p><a href="/contact">Contact the Co-efficient team</a> about your information or to request removal.</p>
  </section></SiteShell>;
}
