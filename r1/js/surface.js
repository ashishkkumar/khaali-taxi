// What the wheels run over: smooth tar by the sea, patched roads, rough lanes, paver blocks, speed breakers and potholes.
import * as THREE from 'three';
import { GB, C } from './geo.js';
import { patch } from './patch.js';
import { rng } from './textures.js';

const KIND = { tar: { n: 'tar', amp: .0025, fr: .5, f: 330, g: .5 }, patch: { n: 'patch', amp: .008, fr: 1.1, f: 460, g: .8 }, lane: { n: 'lane', amp: .013, fr: 1.5, f: 540, g: 1 }, paver: { n: 'paver', amp: .011, fr: 3.4, f: 900, g: 1.35 }, deck: { n: 'deck', amp: .003, fr: .4, f: 380, g: .7 } };
const HW = 1.25, HH = .1, CELL = 8;

export function makeSurface(scene, net, D) {
  const r = rng(91), kind = (road, layer) => layer ? KIND.deck : !road ? KIND.patch : road.margin > .15 ? KIND.paver : road.e.ar === 0 ? KIND.tar : road.e.c <= 2 ? KIND.patch : KIND.lane;
  // speed breakers, mid-block on the smaller streets
  const hg = new GB(), yl = C('#e6b01e'), bk = C('#2a2927'); let nb = 0; const near = [];
  for (const e of net.E) { if (e.deck || e.c < 2 || e.c > 3 || e.L < 95 || e.c === 2 && (e.L < 200 || r() < .5)) continue; const s = e.L * (.42 + r() * .16), q = net.at(e, s); if (near.some(p => Math.hypot(p[0] - q.x, p[1] - q.z) < 90)) continue; near.push([q.x, q.z]); e.hump = s; nb++;
    const w = e.w / 2 - .12, n = Math.round(w * 2 / .62), m = 6; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const d0 = -w + i * 2 * w / n, d1 = d0 + 2 * w / n, a = -HW + 2 * HW * j / m, b = a + 2 * HW / m, y = u => .012 + HH * Math.cos(u / HW * Math.PI / 2) ** 2, V = (u, d) => { const o = net.at(e, s + u, d); return [o.x, y(u), o.z]; }, ny = 1, sl = -(y(b) - y(a)) / (b - a); hg.quad(V(a, d0), V(a, d1), V(b, d1), V(b, d0), [q.tx * sl, ny, q.tz * sl], [0, 0, 1, 0, 1, 1, 0, 1], i % 2 ? yl : bk); } }
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), { ground: 1, lamp: '.12' }), hm = new THREE.Mesh(hg.geo(), mat); hm.receiveShadow = true; hm.matrixAutoUpdate = false; scene.add(hm);
  // potholes
  const holes = [], cells = new Map(), pg = new GB(); for (let t = 0; t < 4000 && holes.length < 190; t++) { const e = net.E[Math.floor(r() * net.E.length)]; if (e.deck || e.ar < 2 || e.c < 1 || e.c > 4 || e.L < 40) continue; const lo = e.t[0] + 8, hi = e.L - e.t[1] - 8; if (hi - lo < 6) continue; const s = lo + r() * (hi - lo); if (e.hump && Math.abs(s - e.hump) < 5) continue; const q = net.at(e, s, (r() - .5) * (e.w - 2)), R = .38 + r() * .42; if (holes.some(h => Math.hypot(h.x - q.x, h.z - q.z) < 26)) continue; const h = { x: q.x, z: q.z, R, dep: .05 + R * .06 }; holes.push(h);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (Math.floor(q.x / CELL) + i) + ',' + (Math.floor(q.z / CELL) + j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(h); }
    const N = 13, rim = [], c0 = C('#17140f'), c1 = C('#3b352c'), c2 = C('#7b7468'); for (let i = 0; i < N; i++) { const a = i / N * 6.283, k = .78 + r() * .4; rim.push([Math.cos(a) * R * k, Math.sin(a) * R * k * .85]); } const base = pg.p.length / 3; pg.v(h.x, .02, h.z, 0, 1, 0, 0, 0, c0); for (const [k, c] of [[.62, c1], [1, c2]]) for (const [x, z] of rim) pg.v(h.x + x * k, .021, h.z + z * k, 0, 1, 0, 0, 0, c); for (let i = 0; i < N; i++) { const j = (i + 1) % N; pg.i.push(base, base + 1 + j, base + 1 + i, base + 1 + i, base + 1 + j, base + 1 + N + j, base + 1 + i, base + 1 + N + j, base + 1 + N + i); } }
  const wetM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }), pm = new THREE.Mesh(pg.geo(), wetM); pm.receiveShadow = true; pm.matrixAutoUpdate = false; scene.add(pm);
  const hump = (e, s) => { if (!e.hump) return 0; const u = Math.abs(s - e.hump); return u < HW ? HH * Math.cos(u / HW * Math.PI / 2) ** 2 : 0; };
  const at = (x, z) => { const n = net.near(x, z, 0, null, 1); if (!n) return { y: 0, hole: 0 }; const k = clampK(n.margin); let y = .165 * k + (k < .5 ? hump(n.e, n.s) : 0), hole = 0; const c = cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (c) for (const h of c) { const d = Math.hypot(x - h.x, z - h.z); if (d < h.R) { hole = h.dep * Math.min(1, (1 - d / h.R) * 2.4); y -= hole; } } return { y, hole }; }, clampK = m => Math.max(0, Math.min(1, m / .3 + .5));
  return { kind, at, hump, holes, breakers: nb, rain(v) { wetM.roughness = .95 - v * .9; wetM.metalness = v * .35; } };
}
