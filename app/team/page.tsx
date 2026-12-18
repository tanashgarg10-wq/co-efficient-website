import type { Metadata } from 'next';
import SiteShell from '../components/SiteShell';
import { siteContent } from '../content';

export const metadata: Metadata = {
  title: 'Our team — Co-efficient',
  description: 'Meet the co-founders behind Co-efficient: Tanash Garg and Juhi Mundra.',
};

export default function TeamPage() {
  return <SiteShell active="/team">
    <div className="founders-page">
      <section className="founders-intro section-shell">
        <p className="editorial-label">The people behind Co-efficient</p>
        <h1>A small team.<br />A shared belief.</h1>
        <p>We’re building a place for people to learn with, and from, each other.</p>
      </section>
      <section className="founders-grid section-shell" aria-label="Co-founders">
        {siteContent.founders.map((founder) => <article key={founder.name} className="founder-card">
          <div className={'founder-portrait' + (founder.name === 'Juhi Mundra' ? ' founder-portrait-juhi' : '')}>
            {founder.photo && <img src={founder.photo} alt={founder.name} width={founder.name === 'Juhi Mundra' ? 1536 : 1254} height={founder.name === 'Juhi Mundra' ? 2048 : 1254} decoding="async" />}
          </div>
          <div className="founder-caption"><h2>{founder.name}</h2><p>{founder.role}</p></div>
        </article>)}
      </section>
      <section className="founders-closing section-shell">
        <p>A question, an idea, or just a hello.</p>
        <a className="editorial-link" href="/contact">Get in touch</a>
      </section>
    </div>
  </SiteShell>;
}
