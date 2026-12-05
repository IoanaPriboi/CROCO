import mascot from '../assets/croco-mascot-v1.png';
import type { Session } from '../contracts';
import { SessionImport } from './SessionImport';

export function Start({ protocol, onStart, onImport }: { protocol: 'draw-v1' | 'mvp-v1'; onStart: () => void; onImport: (session: Session) => void }) {
  return <section className="start-content" aria-labelledby="page-title">
    <img className="mascot" src={mascot} width={1312} height={1199} alt="Croco, a green crocodile with one robotic eye" />
    <h1 id="page-title">Human or AI?</h1>
    <p className="intro-copy">{protocol === 'draw-v1' ? 'One tree. Your own way of drawing it.' : 'Two trees. One moving dot. Your own way.'}</p>
    <div className="start-area">
      <button type="button" onClick={onStart} aria-describedby="start-note">Start session</button>
      <p id="start-note">Pointer movements and timing are recorded locally.</p>
    </div>
    <SessionImport onImport={onImport} />
    <details className="about-prototype">
      <summary>About this prototype</summary>
      <p>{protocol === 'draw-v1' ? 'Draw a tree and replay your drawing.' : 'Draw a tree, follow a moving dot, then draw again. Compare your two drawings and replay each one.'} No camera is used. Nothing is uploaded; export a file to keep your data after closing this page.</p>
      <p>CROCO explores behavioral verification. It does not provide a validated human or AI verdict. This drawing trial requires visual and pointer input.</p>
      <p className="brand-definition">Challenge-Response Observation for Classifying Operators</p>
    </details>
  </section>;
}
