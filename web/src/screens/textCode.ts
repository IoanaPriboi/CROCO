/**
 * Text probe code for presentation static-distorted-v4-5px-seeded.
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
