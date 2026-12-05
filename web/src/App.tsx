import wordmark from './assets/croco-wordmark-v1.png';
import mascot from './assets/croco-mascot-v1.png';

export default function App() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <img className="wordmark" src={wordmark} width={2172} height={724} alt="CROCO" />
        <span className="preview-label">Preview</span>
      </header>

      <main id="main" tabIndex={-1} className="start-screen">
        <section className="start-content" aria-labelledby="page-title">
          <img
            className="mascot"
            src={mascot}
            width={1312}
            height={1199}
            alt="Croco, a green crocodile with one robotic eye"
          />
          <h1 id="page-title">Human or AI?</h1>
          <p className="intro-copy">A few challenges. Your own way of doing them.</p>

          <div className="start-area">
            <button type="button" disabled aria-describedby="start-note">Start session</button>
            <p id="start-note" role="status">Challenges are not available in this preview yet.</p>
          </div>

          <details className="about-prototype">
            <summary>About this prototype</summary>
            <p>
              Draw a tree, follow a moving point, then draw again.
              Compare the drawings and replay your interactions.
              These activities are being built.
            </p>
            <p>
              CROCO is an experiment in behavioral verification. It does not
              provide a validated human or AI verdict. This preview does not
              request camera access or collect interaction data.
            </p>
            <p className="brand-definition">
              Challenge-Response Observation for Classifying Operators
            </p>
          </details>
        </section>
      </main>

      <footer className="site-footer">
        <p>AI evolves. Verification adapts.</p>
      </footer>
    </div>
  );
}
