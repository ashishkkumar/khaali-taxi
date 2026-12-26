// The street network: where every road runs, which one you are on, and what is solid.
import { ring, area } from './geo.js';

const STEP = 3, CELL = 14, SEG = 8, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const key = (i, j) => i * 4096 + j;

export function makeNet(D) {
  const E = D.edges, inc = D.nodes.map(() => []), OPEN = 33;
  // J.J. Flyover: two narrow carriageways a little apart, meeting only at the top, where the last stretch is open for turning round
  const jj = E.filter(e => e.x && e.h), up = jj.find(e => e.h.at(-1) > 3), down = jj.find(e => e.h[0] > 3); if (up && down) { down.a = up.b; for (const e of jj) { e.x = 0; e.w = 8.6; e.shift = 1.2; } }
  E.forEach((e, k) => {
    const p = ring(e.p); if (e.shift) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const l = c.at(-1), q = p.map(v => [...v]); e.L0 = l; q.forEach((v, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, foot = e === up ? c[i] : l - c[i], t = clamp((foot - 8) / 34, 0, 1), k = e.shift * t * t * (3 - 2 * t); p[i] = [v[0] + (b[1] - a[1]) / n * k, v[1] - (b[0] - a[0]) / n * k]; }); }
    const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const L = cum.at(-1), n = Math.max(1, Math.round(L / STEP)), S = new Float32Array((n + 1) * 5); let j = 0;
    for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < p.length - 2 && cum[j + 1] < s) j++; const t = clamp((s - cum[j]) / (cum[j + 1] - cum[j] || 1), 0, 1); S[i * 5] = p[j][0] + (p[j + 1][0] - p[j][0]) * t; S[i * 5 + 1] = p[j][1] + (p[j + 1][1] - p[j][1]) * t; }
    // tangents from neighbouring samples, so the road turns smoothly
    for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = S[b * 5] - S[a * 5], dz = S[b * 5 + 1] - S[a * 5 + 1], l = Math.hypot(dx, dz) || 1; S[i * 5 + 2] = dx / l; S[i * 5 + 3] = dz / l; if (e.h) { const f = i / n * 20, q = Math.min(19, Math.floor(f)); S[i * 5 + 4] = e.h[q] + (e.h[q + 1] - e.h[q]) * (f - q); } }
    Object.assign(e, { k, L, S, m: n, st: L / n, deck: !!e.h, name: D.names[e.n], mr: D.mr[e.n] });
    inc[e.a].push([k, 0]); inc[e.b].push([k, 1]);
  });
  const hash = new Map(); // samples by cell
  for (const e of E) for (let i = 0; i <= e.m; i++) { const c = key(Math.floor(e.S[i * 5] / CELL) + 1000, Math.floor(e.S[i * 5 + 1] / CELL) + 1000); let a = hash.get(c); if (!a) hash.set(c, a = []); a.push(e, i); }

  // point on a road: s metres along, d metres to the right
  const at = (e, s, d = 0) => { const f = clamp(s / e.st, 0, e.m), i = Math.min(e.m - 1, Math.floor(f)), k = f - i, a = i * 5, b = a + 5, S = e.S; let tx = S[a + 2] + (S[b + 2] - S[a + 2]) * k, tz = S[a + 3] + (S[b + 3] - S[a + 3]) * k; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; return { x: S[a] + (S[b] - S[a]) * k - tz * d, z: S[a + 1] + (S[b + 1] - S[a + 1]) * k + tx * d, y: S[a + 4] + (S[b + 4] - S[a + 4]) * k, tx, tz }; };
  // nearest road. margin < 0 means the point is on tarmac. layer 1 looks only at flyovers, 0 only at the ground
  const near = (x, z, layer = 0, keep = null, reach = 2) => {
    let best = null, bs = 1e9, margin = 1e9; const ci = Math.floor(x / CELL) + 1000, cj = Math.floor(z / CELL) + 1000;
    for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) { const c = hash.get(key(i, j)); if (!c) continue; for (let q = 0; q < c.length; q += 2) { const e = c[q]; if (layer < 2 && e.deck !== !!layer) continue; const n = c[q + 1] * 5, S = e.S, dx = x - S[n], dz = z - S[n + 1], al = dx * S[n + 2] + dz * S[n + 3], end = al < 0 && c[q + 1] === 0 || al > 0 && c[q + 1] === e.m; if (Math.abs(al) > e.st * .75 && !end) continue; const d = end ? Math.hypot(dx, dz) : Math.abs(-dx * S[n + 3] + dz * S[n + 2]), m = d - e.w / 2; if (m < margin) margin = m; const sc = m - (e === keep ? 1.6 : 0) - (2 - Math.min(e.c, 2)) * .1; if (sc < bs) { bs = sc; best = [e, c[q + 1], al, -dx * S[n + 3] + dz * S[n + 2], d]; } } }
    if (!best) return null; const [e, i, al, d, dist] = best; return { e, s: clamp(i * e.st + al, 0, e.L), d, dist, margin };
  };

  // ---- solid edges: buildings, compound walls, railings and the sea wall
  const layers = [new Map(), new Map()], put = (m, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) return; const s = { ax: a[0], az: a[1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, l }; const seen = new Set(); for (let t = 0; t <= l + 3; t += 3) { const u = Math.min(t, l), x = Math.floor((a[0] + s.dx * u) / SEG) + 2000, z = Math.floor((a[1] + s.dz * u) / SEG) + 2000; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(x + i, z + j); if (seen.has(k)) continue; seen.add(k); let c = m.get(k); if (!c) m.set(k, c = []); c.push(s); } } };
  const orient = (r, hole) => (area(r) > 0) === !hole ? r : r.slice().reverse(); // the open side is always to (-dz, dx)
  for (const p of D.pas) p.forEach((q, i) => { const r = orient(ring(q), i > 0); for (let k = 0; k < r.length; k++) put(layers[0], r[k], r[(k + 1) % r.length]); });
  const isLow = (x, z) => { const q = near(x, z, 1, null, 1); return q && at(q.e, q.s).y < .3; };
  for (const p of D.deck) p.forEach((q, i) => { const r = orient(ring(q), i > 0); for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 4)); if (up && down && a[0] > 590) continue; for (let u = 0; u < n; u++) { const A = [a[0] + (b[0] - a[0]) * u / n, a[1] + (b[1] - a[1]) * u / n], B = [a[0] + (b[0] - a[0]) * (u + 1) / n, a[1] + (b[1] - a[1]) * (u + 1) / n]; if (!isLow((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) put(layers[1], A, B); } } });
  if (up && down) { const pt = (e, s, d) => { const q = at(e, s, d); return [q.x, q.z]; }; // its own walls, round the turning place at the top
    for (const e of [up, down]) for (let s = 0; s < e.L - .1; s += 3) { const t = Math.min(e.L, s + 3), y = at(e, (s + t) / 2).y; if (y < .3) continue; put(layers[1], pt(e, s, -e.w / 2), pt(e, t, -e.w / 2)); if (!(e === up ? t > e.L - OPEN : s < OPEN)) put(layers[1], pt(e, t, e.w / 2), pt(e, s, e.w / 2)); }
    put(layers[1], pt(up, up.L - 1, -up.w / 2 - 1), pt(down, 1, -down.w / 2 - 1)); put(layers[1], pt(down, OPEN, down.w / 2), pt(up, up.L - OPEN, up.w / 2)); }
  // the height of a flyover above this point, if there is one
  const over = (x, z, slack = 0) => { const n = near(x, z, 1, null, 1); return n && n.margin < slack && n.dist < 40 ? at(n.e, n.s).y : 0; };
  const posts = new Map(); // trees, lamps, signals: [x, z, r]
  const addPost = (x, z, r) => { const k = key(Math.floor(x / SEG) + 2000, Math.floor(z / SEG) + 2000); let c = posts.get(k); if (!c) posts.set(k, c = []); c.push([x, z, r]); };
  // push a circle out of anything solid. Returns null or {nx, nz, over}
  const push = (x, z, r, layer) => {
    const ci = Math.floor(x / SEG) + 2000, cj = Math.floor(z / SEG) + 2000, c = layers[layer].get(key(ci, cj)); let bd = r, hit = null, close = 1e9, cs = null;
    if (c) for (const s of c) { const t = clamp((x - s.ax) * s.dx + (z - s.az) * s.dz, 0, s.l), qx = s.ax + s.dx * t, qz = s.az + s.dz * t, dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz), side = -dx * s.dz + dz * s.dx; if (d < close - 1e-6 || Math.abs(d - close) < 1e-6 && Math.abs(side) > Math.abs(cs[2])) { close = d; cs = [s, d, side, dx, dz]; } }
    if (cs && close < r) { const [s, d, side, dx, dz] = cs; if (side < -1e-4) hit = { nx: -s.dz, nz: s.dx, over: r + d }; else if (d > 1e-4) hit = { nx: dx / d, nz: dz / d, over: r - d }; else hit = { nx: -s.dz, nz: s.dx, over: r }; }
    if (!layer && (!hit || hit.over < .1)) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = posts.get(key(ci + i, cj + j)); if (q) for (const p of q) { const dx = x - p[0], dz = z - p[1], d = Math.hypot(dx, dz), o = r + p[2] - d; if (o > 0 && d > 1e-3 && (!hit || o > hit.over)) hit = { nx: dx / d, nz: dz / d, over: o, post: p }; } }
    return hit;
  };
  const inside = (x, z) => { // even-odd test against the drivable area
    let c = false; for (const p of D.pas) for (const q of p) for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const xi = q[i] / 10, zi = q[i + 1] / 10, xj = q[j] / 10, zj = q[j + 1] / 10; if (zi > z !== zj > z && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  // lanes in the direction of travel; India keeps left, so offsets are negative on two-way roads
  const lanes = e => e.ln || (e.ln = e.o ? Array.from({ length: Math.max(1, Math.floor(e.w / 3.05)) }, (_, i, n = Math.max(1, Math.floor(e.w / 3.05))) => -e.w / 2 + (i + .5) * e.w / n) : Array.from({ length: Math.max(1, Math.floor(e.w / 2 / 3)) }, (_, i, n = Math.max(1, Math.floor(e.w / 2 / 3))) => -e.w / 2 + (i + .5) * e.w / 2 / n));
  return { OPEN, over, E, inc, at, near, push, addPost, posts, inside, lanes, nodes: D.nodes, STEP };
}
