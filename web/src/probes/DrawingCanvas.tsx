import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { DrawingCanvasProps } from '../contracts';
import { createDrawingController, type DrawingController, type DrawnStroke } from './drawing';
import { sizeChanged } from './geometry';
import './probes.css';

function paint(canvas: HTMLCanvasElement, strokes: readonly DrawnStroke[]) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 2.5 * dpr;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1b1f24';
  ctx.fillStyle = '#1b1f24';
  for (const stroke of strokes) {
    const [first, ...rest] = stroke.points;
    if (!first) continue;
    if (rest.length === 0) {
      ctx.beginPath();
      ctx.arc(first.x * w, first.y * h, 1.25 * dpr, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(first.x * w, first.y * h);
    for (const p of rest) ctx.lineTo(p.x * w, p.y * h);
    ctx.stroke();
  }
}

/** Free drawing probe for tree1 and tree2. A supplies instructions, Stop and Retry. */
export function DrawingCanvas(props: DrawingCanvasProps) {
  const { trialId, attempt } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<DrawingController | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  // One controller per trial attempt. Created in the effect so React StrictMode's
  // mount/unmount/mount cycle never shares a disposed controller.
  useEffect(() => {
    const controller = createDrawingController({
      trialId,
      attempt,
      record: (event) => propsRef.current.record(event),
      onComplete: (outcome) => propsRef.current.onComplete(outcome),
      onChange: () => {
        if (canvasRef.current) paint(canvasRef.current, controller.strokes);
        rerender();
      },
    });
    controllerRef.current = controller;
    rerender();

    const canvas = canvasRef.current;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') controller.hidden();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let observer: ResizeObserver | null = null;
    if (canvas && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        const rect = canvas.getBoundingClientRect();
        const start = controller.surface;
        if (controller.state === 'active' && start && sizeChanged(start, rect)) {
          controller.resized({ width: rect.width, height: rect.height });
        }
        paint(canvas, controller.strokes);
      });
      observer.observe(canvas);
    } else if (canvas) {
      paint(canvas, controller.strokes);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
      const pointerId = controller.activePointerId;
      if (canvas && pointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId);
        } catch {
          // Element may already be detached.
        }
      }
      controller.dispose();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [trialId, attempt]);

  const onStart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    controllerRef.current?.start({ width: rect.width, height: rect.height });
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = controllerRef.current;
    if (!c || !c.pointerDown(e, e.currentTarget.getBoundingClientRect())) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is best effort; positions are clamped to the surface anyway.
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    controllerRef.current?.pointerMove(e, e.currentTarget.getBoundingClientRect());
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    controllerRef.current?.pointerUp(e, e.currentTarget.getBoundingClientRect());
  };
  const onPointerCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    controllerRef.current?.pointerCancel(e, 'pointer-cancelled');
  };

  const controller = controllerRef.current;
  const state = controller?.state ?? 'idle';

  return (
    <div className="croco-probe">
      <div className="croco-probe__surface" data-state={state}>
        <canvas
          ref={canvasRef}
          className="croco-probe__canvas"
          aria-label="Drawing area"
          role="img"
          data-testid="drawing-surface"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        />
      </div>
      <div className="croco-probe__controls">
        <button type="button" onClick={onStart} disabled={state !== 'idle'}>
          Start drawing
        </button>
        <button type="button" onClick={() => controllerRef.current?.done()} disabled={!controller?.canFinish}>
          Done
        </button>
      </div>
    </div>
  );
}
