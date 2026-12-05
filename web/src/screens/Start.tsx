import mascot from '../assets/croco-mascot-v1.png';
import type { Session } from '../contracts';
import { SessionImport } from './SessionImport';

export function Start({ protocol, onStart, onImport, collectionOnly = false }: { protocol: 'draw-v1' | 'mvp-v1' | 'full-v1' | 'full-v2' | 'full-v3'; onStart: () => void; onImport: (session: Session) => void; collectionOnly?: boolean }) {
  return <section className="start-content" aria-labelledby="page-title">
    <img className="mascot" src={mascot} width={1312} height={1199} alt="Croco, a green crocodile with one robotic eye" />
    <h1 id="page-title">Human or AI?</h1>
    <p className="intro-copy">{protocol === 'draw-v1' ? 'One tree. Your own way of drawing it.' : 'Two trees. One moving dot. Your own way.'}</p>
    <div className="start-area">
      <button type="button" onClick={onStart} aria-describedby="start-note">Start session</button>
      <p id="start-note">{collectionOnly ? 'Interactions stay in this page until you export a file.' : 'Interactions are recorded and sent for analysis. Saving is optional.'}</p>
    </div>
    <SessionImport onImport={onImport} />
    <details className="about-prototype">
      <summary>About this prototype</summary>
      <p>{protocol === 'draw-v1' ? 'Draw a tree and replay your drawing.' : 'Draw a tree, follow a moving dot, then draw again.'} {['full-v1', 'full-v2', 'full-v3'].includes(protocol) && 'Copy a short text, then close a loading screen or wait for it to finish.'} Compare your drawings and replay each one.</p>
      <p>Pointer positions and timing inside this page are recorded during active challenges, including movements between strokes. Display size and scale changes are also recorded during the text challenge. No camera is used. Typed characters are not recorded. {collectionOnly ? 'Nothing is uploaded automatically. Export your session before closing or refreshing this page.' : 'Analysis does not save your session; choose Save to server or export a file to keep a copy.'}</p>
      <p>CROCO explores behavioral verification. It does not provide a validated human or AI verdict. This drawing trial requires visual and pointer input.</p>
      <p className="brand-definition">Challenge-Response Observation for Classifying Operators</p>
    </details>
  </section>;
}
