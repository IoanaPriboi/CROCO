import wordmark from './assets/croco-wordmark-v1.png';
import mascot from './assets/croco-mascot-v1.png';

export default function App() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <img className="wordmark" src={wordmark} width={2172} height={724} alt="CROCO" />
        <span className="preview-label">Development preview</span>
      </header>

      <main id="main" tabIndex={-1} className="intro-layout">
        <section className="brand-panel" aria-label="About CROCO">
          <p className="brand-context">Meet your curious side.</p>
          <img
            className="mascot"
            src={mascot}
            width={1312}
            height={1199}
            alt="Croco, a green crocodile with one robotic eye"
          />
          <p className="brand-promise">AI evolves.<br />Verification adapts.</p>
        </section>

        <section className="readiness-panel" aria-labelledby="page-title">
          <div>
            <p className="chapter-label">The CROCO experiment</p>
            <h1 id="page-title">Human or AI?</h1>
            <p className="intro-copy">
              A tree, a moving point, and your own way of doing things.
              Explore how people and AI approach the same challenges.
            </p>
          </div>

          <div className="readiness-status" role="status">
            <span className="status-label">First challenge</span>
            <h2>Drawing module pending integration</h2>
            <p>The drawing challenge is not available yet. No session is being recorded.</p>
          </div>

          <div className="start-area">
            <button type="button" disabled aria-describedby="start-note">Start session</button>
            <p id="start-note">Available when the drawing challenge is connected.</p>
          </div>

          <details className="about-prototype">
            <summary>About this prototype</summary>
            <p>
              CROCO is an experiment in behavioral verification. It does not
              provide a validated human or AI verdict. This preview does not
              request camera access or collect interaction data.
            </p>
          </details>
        </section>
      </main>

      <section className="journey" aria-labelledby="journey-title">
        <h2 id="journey-title">The path ahead</h2>
        <ol className="journey-steps">
          <li><span className="step-number" aria-hidden="true">1</span><div><h3>Draw</h3><p>Two trees, drawn freely.</p></div></li>
          <li><span className="step-number" aria-hidden="true">2</span><div><h3>Follow</h3><p>Stay with the moving point.</p></div></li>
          <li><span className="step-number" aria-hidden="true">3</span><div><h3>Compare</h3><p>Replay your interactions.</p></div></li>
        </ol>
        <p className="journey-note">Planned activities. The first challenge is being connected.</p>
      </section>

      <footer className="site-footer">
        <span>Challenge-Response Observation for Classifying Operators</span>
        <span>Hackathon 2080</span>
      </footer>
    </div>
  );
}
