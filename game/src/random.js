export function createRng(seed) {
 let s = (seed >>> 0) || 1;
 function next() {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 }
 const range = (a, b) => a + next() * (b - a);
 const int = (a, b) => Math.floor(range(a, b + 1));
 const pick = (xs) => xs[Math.floor(next() * xs.length)];
 return { next, range, int, pick };
}
