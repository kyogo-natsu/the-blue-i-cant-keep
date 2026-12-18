export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function releaseTarget(progress, delta, direction) {
  return Math.abs(delta) < 7 ? (direction > 0 ? 1 : 0) : (progress > .5 ? 1 : 0);
}
export function pileHeight(index, turned, count, thickness) {
  return .075 + (turned ? index : count - 1 - index) * thickness;
}
