import SiteShell from './components/SiteShell';

export default function Home() {
  return <SiteShell active="/">
    <div className="landing">
      <section className="landing-hero section-shell" aria-labelledby="home-title">
        <div className="landing-intro">
          <div>
            <p className="editorial-label">A community for curious minds</p>
            <h1 id="home-title">Find your people.<br />Learn together.</h1>
          </div>
          <div className="landing-welcome">
            <p>A place to explore your interests,<br className="desktop-break" /> share what you know, and make<br className="desktop-break" /> progress together.</p>
            <a className="button editorial-button" href="/signup">Join Co-efficient</a>
          </div>
        </div>
        <figure className="community-artwork">
          <img src="/images/community-background.png" alt="Soft blue figures gathered in a dreamlike landscape of golden stars" width={1536} height={1024} fetchPriority="high" />
          <figcaption>A little curiosity.<br />A world of possibility.</figcaption>
        </figure>
      </section>
      <section className="landing-story section-shell" aria-labelledby="story-title">
        <div className="landing-story-heading">
          <p className="editorial-label">The idea is simple</p>
          <h2 id="story-title">Good company.<br />Real progress.</h2>
          <a className="editorial-link" href="/aim">More about us</a>
        </div>
        <div className="landing-principles">
          <article><h3>A shared interest.</h3><p>Something you want to learn. People who are curious about it too.</p></article>
          <article><h3>A little structure.</h3><p>A goal to work towards, with room to learn at your own pace.</p></article>
          <article><h3>Someone in your corner.</h3><p>Exchange ideas, work through questions, and keep each other going.</p></article>
        </div>
      </section>
      <section className="landing-closing section-shell" aria-labelledby="invitation-title">
        <h2 id="invitation-title">There’s room for<br className="mobile-break" /> your curiosity.</h2>
        <a className="button editorial-button editorial-button-outline" href="/signup">Come join us</a>
      </section>
    </div>
  </SiteShell>;
}
