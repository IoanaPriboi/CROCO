import type { Scalar } from '../contracts';

const finite = (value: number | undefined, positive = false): number | null =>
  typeof value === 'number' && Number.isFinite(value) && (!positive || value > 0) ? value : null;

/** Observations only. DPR can change with either desktop zoom or a different display. */
export function textDisplayState(panel: HTMLElement): Record<string, Scalar> {
  const visual = window.visualViewport;
  const text = panel.querySelector('.challenge-text');
  const characterSizes = text ? Array.from(text.children, letter =>
    finite(Number.parseFloat(getComputedStyle(letter).fontSize), true)) : [];
  return {
    displayCapture: 'text-viewport-v1',
    viewportWidth: finite(window.innerWidth, true), viewportHeight: finite(window.innerHeight, true),
    pixelRatio: finite(window.devicePixelRatio, true),
    visualScale: finite(visual?.scale, true), visualWidth: finite(visual?.width, true), visualHeight: finite(visual?.height, true),
    visualOffsetX: finite(visual?.offsetLeft), visualOffsetY: finite(visual?.offsetTop),
    textFontSizeCssPx: text ? finite(Number.parseFloat(getComputedStyle(text).fontSize), true) : null,
    textCharacterFontSizesCssPx: characterSizes.length > 0 && characterSizes.every(size => size !== null)
      ? characterSizes.join(',') : null,
  };
}
