export default function App() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <span className="wordmark">CROCO</span>
        <span className="preview-label">Development preview</span>
      </header>

      <main id="main" tabIndex={-1} className="intro-layout">
        <section className="brand-panel" aria-label="About CROCO">
          <p className="brand-context">Hackathon 2080</p>
          <div>
            <p className="brand-name" aria-hidden="true">CROCO</p>
            <p className="brand-promise">AI evolves.<br />Verification adapts.</p>
          </div>
          <p className="brand-definition">
            Challenge-Response Observation for Classifying Operators
          </p>
        </section>

        <section className="readiness-panel" aria-labelledby="page-title">
          <div>
            <h1 id="page-title">Human or AI?</h1>
            <p className="intro-copy">
              Explore how people and AI approach the same challenges.
              Draw, follow a moving point, and compare the interactions.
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

      <footer className="site-footer">
        <span>A shared experiment in human and AI interaction.</span>
        <span>CROCO / 2080</span>
      </footer>
    </div>
  );
}
