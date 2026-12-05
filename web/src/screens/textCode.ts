/**
 * Seeded text code, unchanged since presentation v4.
 *
 * Six characters derived only from the session challengeSeed, so the shown code
 * can be reproduced from an export without storing it. The alphabet leaves out
 * look-alike characters (0/O, 1/I/L, 2/Z, 5/S, 8/B).
 */
export const TEXT_CODE_ALPHABET = 'ACDEFGHJKMNPRTUVWXY34679';
export const TEXT_CODE_LENGTH = 6;

/** mulberry32: small deterministic PRNG returning values in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function textCodeFor(challengeSeed: number): string {
  const next = mulberry32(challengeSeed);
  let code = '';
  for (let i = 0; i < TEXT_CODE_LENGTH; i += 1) code += TEXT_CODE_ALPHABET[Math.floor(next() * TEXT_CODE_ALPHABET.length)];
  return code;
}

/** v5 uses two characters of each size, in a reproducible per-session order. */
export function textFontSizesFor(challengeSeed: number): number[] {
  const next = mulberry32(challengeSeed ^ 0x74657874);
  const sizes = [6, 7, 8, 6, 7, 8];
  for (let i = sizes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [sizes[i], sizes[j]] = [sizes[j], sizes[i]];
  }
  return sizes;
}
