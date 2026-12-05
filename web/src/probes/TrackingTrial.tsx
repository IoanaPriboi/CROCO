import { useEffect, useReducer, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { TrackingTrialProps } from '../contracts';
import { sizeChanged } from './geometry';
import { createTrackingController, type TrackingController } from './tracking';
import './probes.css';

/** 20 s moving-dot probe. A supplies the instruction text, Stop and Retry. */
export function TrackingTrial(props: TrackingTrialProps) {
  const { attempt, challengeSeed, targetMode } = props;
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<TrackingController | null>(null);
  const rafRef = useRef<number | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    const controller = createTrackingController({
      attempt,
      challengeSeed,
      targetMode,
      record: (event) => propsRef.current.record(event),
      onComplete: (outcome) => propsRef.current.onComplete(outcome),
      onChange: () => {
        if (controller.state !== 'active') rerender();
      },
    });
    controllerRef.current = controller;
    rerender();

    const surface = surfaceRef.current;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') controller.hidden();
    };
    document.addEventListener('visibilitychange', onVisibility);
    let observer: ResizeObserver | null = null;
    if (surface && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        const rect = surface.getBoundingClientRect();
        const start = controller.surface;
        if (controller.state === 'active' && start && sizeChanged(start, rect)) {
          controller.resized({ width: rect.width, height: rect.height });
        }
      });
      observer.observe(surface);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      controller.dispose();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [attempt, challengeSeed, targetMode]);

  const loop = (controller: TrackingController) => {
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (controllerRef.current !== controller) return;
      const position = controller.frame(performance.now());
      const dot = dotRef.current;
      if (position && dot) {
        dot.style.left = `${position.x * 100}%`;
        dot.style.top = `${position.y * 100}%`;
        dot.style.visibility = 'visible';
      }
      if (controller.state === 'active') loop(controller);
    });
  };

  const onStart = () => {
    const controller = controllerRef.current;
    const surface = surfaceRef.current;
    if (!controller || !surface) return;
    const rect = surface.getBoundingClientRect();
    if (controller.start({ width: rect.width, height: rect.height }, () => performance.now())) {
      rerender();
      loop(controller);
    }
  };

  const rectOf = (e: ReactPointerEvent<HTMLDivElement>) => e.currentTarget.getBoundingClientRect();
  const controller = controllerRef.current;
  const state = controller?.state ?? 'idle';

  return (
    <div className="croco-probe">
      {/* Same structure as DrawingCanvas: the bordered frame holds a borderless
          100% x 100% area. Size, pointer events and normalization use the area,
          so tree1, tracking and tree2 report identical surface dimensions. */}
      <div className="croco-probe__surface" data-state={state}>
        <div
          ref={surfaceRef}
          className="croco-probe__area croco-probe__interactive"
          data-testid="tracking-surface"
          role="img"
          aria-label="Tracking area with a moving dot"
          onPointerDown={(e) => controllerRef.current?.pointerDown(e, rectOf(e))}
          onPointerMove={(e) => controllerRef.current?.pointerMove(e, rectOf(e))}
          onPointerUp={(e) => controllerRef.current?.pointerUp(e, rectOf(e))}
          onPointerLeave={(e) => controllerRef.current?.pointerGone(e, 'pointer-left')}
          onPointerCancel={(e) => controllerRef.current?.pointerGone(e, 'pointer-cancelled')}
        >
          <div ref={dotRef} className="croco-probe__dot" data-testid="tracking-dot" hidden={state !== 'active'} />
        </div>
      </div>
      <div className="croco-probe__controls">
        <button type="button" onClick={onStart} disabled={state !== 'idle'}>
          Start tracking
        </button>
      </div>
    </div>
  );
}
