// Which graphics setting suits this device. A player's own choice always wins; this only fills in when they have not made one.
export const NAMES = { low: 'Low', mid: 'Medium', high: 'High' };
export function guess({ gl = '', touch = false, cores = 8, mem = 8 }) {
  if (/swiftshader|llvmpipe|basic render|softpipe|software/i.test(gl)) return 'low'; // no graphics chip at all
  if (touch) return 'low';
  if (/RTX|\bRX ?[67]\d{3}|\bRX ?9\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(gl) && cores >= 8) return 'high';
  if (/Mali|Adreno|PowerVR|Videocore/i.test(gl) || /Intel/i.test(gl) && !/Iris|Arc|Xe/i.test(gl) || cores <= 4 || mem <= 4) return 'low';
  return 'mid';
}
// Sharpness: how many real pixels are drawn for each one on the page. Phones have small, very fine screens, so they get a budget instead of a flat cap.
const CAP = { low: 1, mid: 1.25, high: 1.75 }, TOUCH = { low: [1.5, .75e6], mid: [1.7, 1.3e6], high: [2, 2.4e6] };
export const sharpness = (q, touch, w, h, dpr) => { if (!touch) return Math.min(dpr, CAP[q]); const [cap, px] = TOUCH[q]; return Math.min(dpr, cap, Math.max(1, Math.sqrt(px / (w * h)))); };
export const below = { high: 'mid', mid: 'low' };
