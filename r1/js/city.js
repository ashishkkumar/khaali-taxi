// Builds the open city. Ground, walls and roofs are laid once in map cells; balconies, awnings, tanks,
// markings and wall details are built as you approach and thrown away behind you.
import { batch } from './batch.js';
import { SEEN } from './lod.js';
import * as THREE from 'three';
import { spill, GB, ring, outward, area, C } from './geo.js';
import * as TX from './textures.js';
import { patch, U } from './patch.js';
import { landmarks } from './landmarks.js';
import { skins, buildDecks } from './flyover.js';
import { areas, AREA_COL } from './areas.js';
import { CIVIC } from './fort.js';
import { SHELLS as S1 } from './gothic.js';
import { SHELLS as S2, FENCES, isStadium } from './deco.js';
const SHELLS = [...S1, ...S2];
export { U, patch };

const COL = {
  deco: ['#efe0c0', '#f2d9b8', '#e9c7a6', '#f0e6d2', '#e3d3a9', '#dfb99e', '#d3d9c4', '#efc4a8', '#f4ead5', '#e8d9b0'],
  old: ['#c9b38c', '#b98f72', '#8fa7a3', '#d8c8a4', '#a9b7a0', '#c48f7a', '#b7ab98', '#d9b36c', '#93a9b8'],
  fort: ['#c8b48e', '#b7a27e', '#a39680', '#d6c7a5', '#9a9080', '#cbb083', '#c9a183', '#d9cdb4'], glass: ['#e8eef0', '#cfdbe0', '#dfe3e0'], tower: ['#cfcfca', '#b9b5aa', '#d9d2c4', '#aab2b4', '#e2ddd0'], far: ['#d6d0c4', '#c7bfb0', '#e0dacb', '#b8b6b0', '#cdbfa9']
};
const BASE = 240, FINE = 120;

export async function buildCity(D, net, scene, load, onStep) {
  const M = {}, W = C('#fff'), r = TX.rng(11), pick = a => a[Math.floor(r() * a.length)], pause = () => new Promise(q => setTimeout(q));
  const [aD, aN, aR, pD, pN, iD, iN, gD, sD, sN] = await Promise.all(['asphalt_d', 'asphalt_n', 'asphalt_r', 'plastered_d', 'plastered_n', 'interlocking_d', 'interlocking_n', 'leafy_d', 'white_d', 'white_n'].map(n => load(`assets/${n}.jpg`, /_d$/.test(n))));
  onStep('Painting facades'); await pause();
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o }), k3 = (a, b = a, c = a) => new THREE.Color(a, b, c);
  M.road = patch(S({ color: k3(1.25, 1.24, 1.22), map: aD, normalMap: aN, roughnessMap: aR, roughness: 1, normalScale: new THREE.Vector2(.8, .8) }), { ground: 1, lamp: '.10' });
  M.walk = patch(S({ color: k3(1.5, 1.45, 1.36), map: iD, normalMap: iN, roughness: .95 }), { ground: 1, lamp: '.16' });
  M.earth = patch(S({ color: k3(1.05, .98, .85), map: pD, roughness: 1 }), { ground: 1, lamp: '.05' });
  M.grass = patch(S({ color: k3(1.5, 1.45, 1.1), map: gD, roughness: 1 }), { ground: 1, lamp: '.03' });
  M.trim = patch(S({ color: k3(1.25), map: pD, normalMap: pN, normalScale: new THREE.Vector2(.5, .5), side: THREE.DoubleSide }), { lamp: '.07' }); M.fine = patch(M.trim.clone(), { lamp: '.07' }); M.det = patch(M.trim.clone(), { lamp: '.07', csmt: 1 });
  M.stone = patch(S({ color: k3(1.3), map: sD, normalMap: sN }), { lamp: '.12', csmt: 1 });
  M.paint = patch(S({ roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { ground: 1, lamp: '.14' });
  M.roof = patch(S({ map: pD, roughness: 1 }), { ground: 1 });
  M.kerb = patch(S({ map: TX.board(64, 16, (g, w, h) => { g.fillStyle = '#e9b90f'; g.fillRect(0, 0, w, h); g.fillStyle = '#201e1b'; g.fillRect(w / 2, 0, w / 2, h); g.fillStyle = '#0002'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }), side: THREE.DoubleSide }), { lamp: '.12' }); M.kerb.map.wrapS = THREE.RepeatWrapping;
  M.rail = patch(S({ map: TX.board(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; for (let i = 0; i < 4; i++) { const x = 16 + i * 32; g.beginPath(); g.moveTo(x, h); g.lineTo(x, 14); g.stroke(); g.beginPath(); g.moveTo(x - 9, 18); g.lineTo(x, 0); g.lineTo(x + 9, 18); g.fill(); } g.fillRect(0, 34, w, 9); g.fillRect(0, 104, w, 9); }), alphaTest: .4, side: THREE.DoubleSide, roughness: .6 }), { lamp: '.1' }); M.rail.map.wrapS = THREE.RepeatWrapping;
  for (const [s, k] of [['deco', 1], ['decoB', 2], ['old', 3], ['oldB', 4], ['fort', 5], ['tower', 6], ['glass', 7]]) { const f = TX.facade(s.replace('B', ''), k); M[s] = patch(S({ ...f, roughness: 1, normalScale: new THREE.Vector2(.9, .9) }), { win: '4.,4.', lit: '.42', ...(s === 'fort' ? { csmt: 1 } : {}) }); await pause(); }
  M.far = patch(S({ map: M.tower.map, emissiveMap: M.tower.emissiveMap }), { win: '4.,4.', lit: '.42' });
  for (const k of ['shop', 'arcade', 'res']) M['g_' + k] = patch(S({ ...TX.shops(k, 21), roughness: .8 }), { win: '8.,1.', lit: '.2', pow: '1.5' });
  M.shopB = patch(S({ ...TX.shops('shop', 55), roughness: .8 }), { win: '8.,1.', lit: '.2', pow: '1.5' });
  { const [cc, g2] = TX.cv(8, 64), gr = g2.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.35, 'rgba(0,0,0,.24)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g2.clearRect(0, 0, 8, 64); g2.fillStyle = gr; g2.fillRect(0, 0, 8, 64); const t = TX.tex(cc, false, false); t.flipY = false; M.ao = new THREE.MeshBasicMaterial({ map: t, color: '#000', transparent: true, depthWrite: false, side: THREE.DoubleSide }); }
  M.white = patch(S({ map: pD, color: k3(1.7, 1.7, 1.66), side: THREE.DoubleSide }), { lamp: '.16' });
  skins(M, S, patch, pD); await pause(); const AR = areas(D, M, S, patch); await pause();
  M.spill = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); // light falling out of a shop onto the pavement
  M.lampGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

  // merged geometry per material per cell
  const FAR = { trim: 900, ao: 380, paint: 620, roof: 1700, road: 2600, walk: 1500, kerb: 420, rail: 650, grass: 1500, earth: 3400, fascia: 1000, mural: 300, room: 330, board: 800, poly: 400, fine: 60, det: 300, lampy: 60, plates: 200, cut: 260, names: 420, motif: 300, jali: 260, spill: 260, signs: 260, gw: 1500, dw: 700, dp: 800, dq: 2400, ds: 1100, db: 300 }, NOSH = new Set(['gw', 'dw', 'ds', 'db', 'fine', 'det', 'lampy', 'plates', 'cut', 'g_in', 'spill', 'names', 'motif', 'jali', 'signs', 'room', 'mural', 'board', 'poly', 'paint', 'far', 'road', 'ao', 'walk', 'earth', 'grass', 'kerb']);
  const DRY = new Set(['fine', 'det', 'lampy', 'cut', 'paint', 'road', 'ao', 'walk', 'earth', 'grass', 'kerb', 'rail']); // at road level: never seen in a wet road
  const store = size => { const c = new Map(); return { c, gb: (m, x, z) => { const k = m + '|' + Math.floor(x / size) + ',' + Math.floor(z / size); let g = c.get(k); if (!g) c.set(k, g = Object.assign(new GB(), { m })); return g; } }; };
  const mesh = g => { const me = new THREE.Mesh(g.geo(), M[g.m]); me.castShadow = !NOSH.has(g.m); me.receiveShadow = g.m !== 'far' && g.m !== 'ao'; if (DRY.has(g.m)) me.layers.set(SEEN); me.matrixAutoUpdate = false; me.geometry.computeBoundingSphere(); const b = me.geometry.boundingSphere; me.userData.c = [b.center.x, b.center.z, b.radius + (FAR[g.m] || 3400)]; scene.add(me); return me; };
  const base = store(BASE), gb = base.gb, cull = [], lots = new Map(), put1 = g => { let a = lots.get(g.m); if (!a) lots.set(g.m, a = []); a.push({ g, far: FAR[g.m] || 3400 }); };

  // ---------- ground
  onStep('Laying 70 km of streets'); await pause();
  // Triangles kilometres long can vanish on screen and show bare earth through the road. So long edges are halved until none is over 60 m, and the pieces go into 480 m blocks.
  const flat = (m, list, y, c, s) => { const cells = new Map(), far = (m === 'earth' ? 160 : 60) ** 2, put = (g, q) => { const n = q[0] + ',' + q[1]; let i = g.seen.get(n); if (i === undefined) g.seen.set(n, i = g.v(q[0], y, q[1], 0, 1, 0, q[0] * s, q[1] * s, c)); return i; };
    for (const p of list) { const g = new GB(); g.poly(p.map(ring), y, c, s); const V = i => [g.p[i * 3], g.p[i * 3 + 2]], todo = []; for (let i = 0; i < g.i.length; i += 3) todo.push([V(g.i[i]), V(g.i[i + 1]), V(g.i[i + 2])]);
      while (todo.length) { const t = todo.pop(); let k = 0, L = 0; for (let j = 0; j < 3; j++) { const u = t[j], v = t[(j + 1) % 3], l = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; if (l > L) { L = l; k = j; } } const u = t[k], v = t[(k + 1) % 3], w = t[(k + 2) % 3];
        if (L > far) { const h = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; todo.push([u, h, w], [h, v, w]); continue; }
        const key = Math.floor((u[0] + v[0] + w[0]) / 1440) + ',' + Math.floor((u[1] + v[1] + w[1]) / 1440); let q = cells.get(key); if (!q) cells.set(key, q = Object.assign(new GB(), { m, seen: new Map() })); q.i.push(put(q, u), put(q, v), put(q, w)); } }
    for (const q of cells.values()) put1(q); };
  flat('earth', D.land, -.06, C('#cbb793'), .12); flat('road', D.roads, 0, W, .11); flat('grass', D.parks, .03, C('#c2cc9a'), .2); flat('walk', D.walk, .16, W, .4); await pause();
  // kerbs, only where pavement meets road
  for (const p of D.walk) p.forEach((q, i) => { let o = ring(q); if ((area(o) > 0) === (i === 0)) o = o.slice().reverse(); let L = 0; for (let k = 0; k < o.length; k++) { const a = o[k], b = o[(k + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, n = net.near(mx, mz, 0, null, 1); if (n && n.margin < .9) gb('kerb', mx, mz).wall(a[0], a[1], b[0], b[1], -.04, .165, L / 2.4, (L + l) / 2.4, 0, 1, W); L += l; } });
  await pause();
  // sea wall skirt, parapet and tetrapods
  const wall = [], tet = [], sea = D.sea.map(p => ring(p[0])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0], wc = C('#8d8474');
  for (let i = 0; i < sea.length; i++) { const a = sea[i], b = sea[(i + 1) % sea.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 900 || l < .2) continue; const sg = area(sea) > 0 ? 1 : -1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, ox = dz * sg, oz = -dx * sg, w = sg > 0 ? [a, b] : [b, a]; gb('trim', a[0], a[1]).wall(w[0][0], w[0][1], w[1][0], w[1][1], -7, .1, 0, l / 4, 0, 1.5, wc); if (a[0] > -1150 && a[0] < -300 && a[1] > -1100 && a[1] < 1010) for (let t = 0; t < l; t += 1.5) for (let k = 0; k < 4; k++) tet.push([a[0] + dx * t - ox * (1.4 + k * 1.7) + r() - .5, -.9 - k * .78 + r() * .5, a[1] + dz * t - oz * (1.4 + k * 1.7) + r() - .5]); }
  // fences: s sea parapet, r park railing, w compound wall
  const wcol = ['#f0e2c2', '#e6d0a4', '#d9c9aa', '#ece0c9', '#efcf9e', '#d2dccb', '#e8c7a5'].map(C), iron = C('#2d4a3a'), iron2 = C('#3a3d40'), stone = C('#b8ad99');
  for (const [k, f] of D.fence) {
    let p = ring(f), n0 = net.near(p[0][0], p[0][1], 0, null, 3), ar = n0 ? n0.e.ar : 3, atCsmt = p[0][0] > 674 && p[0][0] < 700 && p[0][1] > -222 && p[0][1] < -80, open = k === 'w' && (atCsmt ? !!r() || true : ar < 3 ? r() < .85 : ar === 6 ? r() < .15 : r() < .62), c = k === 's' ? stone : k === 'r' || open ? (r() < .5 ? iron : iron2) : pick(wcol), pl = open ? pick(wcol) : stone, h = 1.15 + Math.floor(r() * 4) * .2, ph = open ? .3 + r() * .2 : .22; if (k === 'w' && !open && p.some(v => v[0] > 126 && v[0] < 172 && v[1] > 730 && v[1] < 1096 || v[0] > 540 && v[0] < 668 && v[1] > -300 && v[1] < -160)) { open = true; c = iron2; pl = C('#8d8676'); ph = .38; } // iron railings before the court, the University and the Municipal building
    if (k === 'w' && FENCES.some(q => p.every(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < q[2] * 2) && p.some(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < q[2] * .5))) continue;
    let u = 0;
    for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -dz, nz = dx;
      if (k === 'w' && ar === 0 && l > .5) { const g = gb('trim', mx, mz), n = Math.max(1, Math.round(l / 2.4)); g.box(mx - nx * .1, .3, mz - nz * .1, l / 2 + .02, .3, .13, dx, dz, W); g.box(mx - nx * .1, 1.38, mz - nz * .1, l / 2 + .04, .07, .16, dx, dz, W); gb('motif', mx, mz).quad([a[0] + nx * .02, .58, a[1] + nz * .02], [b[0] + nx * .02, .58, b[1] + nz * .02], [b[0] + nx * .02, 1.32, b[1] + nz * .02], [a[0] + nx * .02, 1.32, a[1] + nz * .02], [nx, 0, nz], [.5, .52, .5 + .5 * Math.min(1, l / 2.4), .52, .5 + .5 * Math.min(1, l / 2.4), .98, .5, .98], W); for (let j = 0; j <= n; j++) { const t = l * j / n; if (j % 2 === 0) { g.box(a[0] + dx * t - nx * .1, .8, a[1] + dz * t - nz * .1, .16, .78, .18, dx, dz, W); g.lathe(a[0] + dx * t - nx * .1, a[1] + dz * t - nz * .1, [[.05, 1.58], [.16, 1.72], [.17, 1.84], [.1, 1.97], [0, 2]], 7, C('#fff6dc')); } } continue; }
      if (k === 's') { gb('trim', mx, mz).box(mx - nx * .4, .5, mz - nz * .4, l / 2 + .05, .34, .4, dx, dz, c); for (let t = .7; t < l; t += 1.1) wall.push([a[0] + dx * t - nx * .4, a[1] + dz * t - nz * .4, nx, nz]); }
      else if (k === 'r' || open) { const y0 = ph * 2 + .06, y1 = y0 + (open ? .95 : 1.25); gb('trim', mx, mz).box(mx - nx * .1, ph + .08, mz - nz * .1, l / 2 + .02, ph, .13, dx, dz, pl, .25, false); gb('rail', mx, mz).quad([a[0] - nx * .1, y0, a[1] - nz * .1], [b[0] - nx * .1, y0, b[1] - nz * .1], [b[0] - nx * .1, y1, b[1] - nz * .1], [a[0] - nx * .1, y1, a[1] - nz * .1], [nx, 0, nz], [u, 0, u + l / 1.1, 0, u + l / 1.1, 1, u, 1], c); }
      else { const g = gb('trim', mx, mz); g.box(mx - nx * .1, h / 2 + .1, mz - nz * .1, l / 2 + .02, h / 2, .1, dx, dz, c, .25, false); g.box(mx - nx * .1, h + .13, mz - nz * .1, l / 2 + .05, .05, .15, dx, dz, stone, .25, false); }
      u += l / 1.1; } }
  await pause();

  // ---------- buildings: solid shells for everything, details later
  onStep('Raising 3,900 buildings'); await pause();
  const roofC = ['#8f887c', '#9a9284', '#7d776d', '#a39a8a'].map(C), tarp = ['#2563a8', '#2b6cb0', '#7b8a92'].map(C), tile = ['#9a4a32', '#a85a3c'].map(C), black = C('#1b1c1e'), acC = C('#dcdad2'), fine = new Map(), posters = []; let count = 0;
  const hide = landmarks.owns(D), front = []; for (const e of net.E) if (e.ar === 0 && e.name === 'Marine Drive') for (let s = 0; s < e.L; s += 8) { const q = net.at(e, s); front.push([q.x, q.z]); }
  const sea2 = (x, z) => { let d = 1e9; for (const q of front) d = Math.min(d, (q[0] - x) ** 2 + (q[1] - z) ** 2); return Math.sqrt(d); };
  for (const b of D.bld) {
    let p = outward(ring(b.p)); const y0 = b.y || 0, st = b.s, far = st === 'far', h = Math.max(3.6, landmarks.height(b)), [cx, cz] = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]); if (hide(cx, cz, b)) continue;
    const ghost = SHELLS.some(q => Math.hypot(q[0] - cx, q[1] - cz) < 3), gb = ghost ? store(BASE).gb : base.gb; // modelled in gothic.js; its shell is built and thrown away, so the dice fall the same for every other building
    let c = C(pick(COL[st])); c.offsetHSL(0, (r() - .5) * .05, (r() - .5) * .06); if (st === 'old' || st === 'fort') c.multiplyScalar(.92);
    if (!far && Math.abs(area(p)) > 4000 && (Math.hypot(cx + 314, cz - 1) < 45 || Math.hypot(cx + 343, cz - 688) < 45)) { if (isStadium(cx, cz)) continue; // stands: pale concrete, ribs and a white canopy. Wankhede has its own model in deco.js
      let R = 0; for (const q of p) R += Math.hypot(q[0] - cx, q[1] - cz) / p.length; const H = 24, w = C('#ece8dd'), rb = C('#c9c4b6'); for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < .3) continue; const dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l; gb('trim', cx, cz).wall(a[0], a[1], q[0], q[1], 0, H, 0, l / 4, 0, 6, w); for (const y of [5, 10.5, 16]) gb('trim', cx, cz).box((a[0] + q[0]) / 2 - dz * .12, y, (a[1] + q[1]) / 2 + dx * .12, l / 2, 1.2, .14, dx, dz, C('#39424a'), .25, false); for (let t = 2; t < l; t += 6) gb('trim', cx, cz).box(a[0] + dx * t - dz * .5, H / 2, a[1] + dz * t + dx * .5, .35, H / 2, .6, dx, dz, rb, .25, false); }
      gb('grass', cx, cz).poly([p], 1, C('#b9d08a'), .2); if (R > 40) gb('white', cx, cz).lathe(cx, cz, [[R * 1.04, H - 1], [R * 1.05, H + 1.5], [R * .72, H + 7], [R * .7, H + 6.4], [R * .98, H]], 48, w); continue; }
    let facing = new Set(b.f); const rd = b.f.length ? net.near(cx, cz, 0, null, 4) : null, onMain = rd && rd.e.c <= 2, drive = b.f.some(i => { const a = p[i], q = p[(i + 1) % p.length], n = a && q && net.near((a[0] + q[0]) / 2, (a[1] + q[1]) / 2, 0, null, 3); return n && n.e.ar === 0; }) || cx < -300 && cz < 560 && cz > -560 && cx > -520 && rd && rd.e.ar === 0, mat = far ? 'far' : st === 'deco' ? (r() < .5 ? 'deco' : 'decoB') : st === 'old' ? (r() < .5 ? 'old' : 'oldB') : st, gH = far || h < 6.4 ? 0 : 4, fl = Math.max(1, Math.round((h - gH) / 3.3)), top = y0 + h, ou = Math.floor(r() * 9) * .25, ov = Math.floor(r() * 9) * .25;
    const Rd = rd || (far ? null : net.near(cx, cz, 0, null, 45)), sh = r() < .5 ? 'g_shop' : 'shopB', gm = st === 'fort' ? (rd && rd.e.c <= 1 ? 'g_arcade' : r() < .72 ? sh : 'g_arcade') : st === 'deco' ? (!drive && onMain && r() < .8 || !drive && r() < .22 ? sh : 'g_res') : st === 'old' ? sh : 'g_res', gu = Math.floor(r() * 8) / 8, kind = far || h < 5 ? '' : st === 'deco' && h > 14 && (drive || sea2(cx, cz) < 44) ? 'md' : st === 'old' && (rd ? rd.e.ar === 6 || rd.e.ar === 5 : cz < -560) ? 'kal' : st !== 'fort' && st !== 'old' || (Rd?.e.ar ?? 9) < 3 || Rd?.e.ar > 4 || !Rd ? '' : Rd.e.ar === 4 ? 'cs' : st === 'old' || !b.f.some(i => { const a = p[i], e = p[(i + 1) % p.length], n = a && e && net.near((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, 0, null, 3); return n && n.e.c <= 2; }) && Math.hypot(cx - 700, cz - 740) > 120 ? 'fb' : 'fo', civic = kind[0] !== 'k' && CIVIC.test(b.n || ''); let u = 0, arcs = null, arks = null, hip = false, lite = c.clone().lerp(W, .35), fresh = false;
    if (kind) { const q = TX.rng(count * 97 + 5), k = Math.floor(q() * 9); c = C(AREA_COL[kind][Math.floor(q() * AREA_COL[kind].length)]); fresh = kind === 'kal' && q() < .07; if (fresh) c = C(AREA_COL.fresh[Math.floor(q() * 6)]); c.offsetHSL(0, (q() - .5) * .08, (q() - .5) * .07); lite = c.clone().lerp(W, kind === 'md' ? .55 : .3); if (kind === 'md') { p.forEach((a, i) => { const e = p[(i + 1) % p.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; if (l > 6 && sea2(mx - (e[1] - a[1]) / l * 6, mz + (e[0] - a[0]) / l * 6) < sea2(mx, mz) - 4 && sea2(mx, mz) < 36) facing.add(i); }); const R = AR.round(p, facing); p = R.p; facing = R.f; arcs = R.arcs; }
      if (kind === 'fo' || kind === 'fb' || kind === 'cs') { if (kind === 'fo' && q() < .8) { const R = AR.round(p, facing); p = R.p; facing = R.f; arcs = R.arcs; } hip = kind === 'cs' && p.length < 9 && q() < .6; if (kind === 'fo' && q() < .12) { c = C('#f3ecdc'); fresh = true; } arks = AR.shell(gb, { p, f: facing, arcs, y0, gH, top, fl, c, lite, q, kind, cx, cz, civic }); }
      else {
      const wm = kind === 'md' ? 'md' : q() < .55 ? 'kal' : 'kalB', gm2 = kind === 'md' ? 'g_md' : q() < .5 ? 'g_kal' : 'g_kalB'; let g2 = k / 8; for (let i = 0; i < p.length; i++) { const a = p[i], e = p[(i + 1) % p.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l < .05) continue; const bays = arcs && AR.isArc({ arcs }, i) ? .5 : Math.max(l < 2 ? .25 : 1, Math.round(l / 3.2)); const side = kind === 'kal' && !facing.has(i), v0 = side ? -gH / 13.2 : 0; gb(side ? 'kalB' : wm, cx, cz).wall(a[0], a[1], e[0], e[1], side ? y0 : y0 + gH, top, u, u + bays / 4, v0, fl / 4, c); if (gH && !side) gb(facing.has(i) ? gm2 : 'g_res', cx, cz).wall(a[0], a[1], e[0], e[1], y0 - .1, y0 + gH, g2, g2 + bays / 8, 0, 1, W); u += bays / 4; g2 += bays / 8; } } }
    else
    for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < .3) continue; const bays = Math.max(l < 2 ? .25 : 1, Math.round(l / 3.2)), u0 = ou + Math.floor(u); gb(mat, cx, cz).wall(a[0], a[1], q[0], q[1], y0 + gH, top, u0, u0 + bays / 4, ov, ov + fl / 4, c); if (gH) { const g0 = gu + Math.floor(u * 8) / 8; gb(facing.has(i) || st === 'fort' ? gm : 'g_res', cx, cz).wall(a[0], a[1], q[0], q[1], y0 - .1, y0 + gH, g0, g0 + bays / 8, 0, 1, st === 'fort' && gm === 'g_arcade' ? lite : W); if (facing.has(i) && gm !== 'g_res') spill(gb('spill', cx, cz), a, q); } u += bays / 4 + .25; }
    const old28 = st === 'old' && r() < .28, tiled = hip || old28 && p.length < 9 && kind !== 'fb' && kind !== 'cs', roof = gb('roof', cx, cz);
    if (tiled) { const pk = [cx, top + 2.8, cz]; for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], n = new THREE.Vector3(q[0] - a[0], 0, q[1] - a[1]).cross(new THREE.Vector3(pk[0] - a[0], 2.8, pk[2] - a[1])).normalize(); if (n.y < 0) n.negate(); const k = roof.p.length / 3, tc = tile[i % 2]; roof.v(a[0], top, a[1], n.x, n.y, n.z, 0, 0, tc); roof.v(q[0], top, q[1], n.x, n.y, n.z, 2, 0, tc); roof.v(...pk, n.x, n.y, n.z, 1, 2, tc); roof.i.push(k, k + 1, k + 2); } } else roof.poly([p], top - .02, pick(roofC), .15);
    if (!far) { const k = Math.floor(cx / FINE) + ',' + Math.floor(cz / FINE); if (!fine.has(k)) fine.set(k, { b: [], e: [], x: (Math.floor(cx / FINE) + .5) * FINE, z: (Math.floor(cz / FINE) + .5) * FINE, on: null }); (ghost ? [] : fine.get(k).b).push({ p, st, h, gH, fl, top, c, lite, tiled, cx, cz, kind, arcs, arks: arks || undefined, civic, fresh, n: b.n || '', f: facing, seed: Math.floor(r() * 1e9), A: Math.abs(area(p)) }); }
    if (st !== 'deco') for (const i of b.f) if (r() < .42) { if (kind) { r(); r(); continue; } const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l > 5) { const dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, t = r() * .7 + .15; if (!ghost) posters.push([a[0] + dx * l * t - dz * .06, 1.5 + r() * .5, a[1] + dz * l * t + dx * .06, Math.atan2(-dz, dx)]); } }
    if (++count % 400 === 0) await pause();
  }

  // ---------- flyovers
  const fly = buildDecks({ net, D, gb, M });

  const LM = landmarks({ gb, C, D, scene, M, net, U, S, patch });
  onStep('Merging the city'); await pause();
  { for (const g of base.c.values()) if (g.i.length) put1(g); base.c.clear(); let n = 0; for (const [k, a] of lots) { cull.push(batch(scene, a, M[k], o => { o.castShadow = !NOSH.has(k); o.receiveShadow = k !== 'far' && k !== 'ao' && k !== 'spill'; if (k === 'spill') o.renderOrder = 2; if (DRY.has(k)) o.layers.set(SEEN); })); if (++n % 3 === 0) await pause(); } lots.clear(); }

  // Malabar Hill across the bay, from open elevation data
  { const H = D.hill, g = new GB(), a = C('#4d5b3c'), b = C('#6f6a50'); for (let j = 0; j < H.h; j++) for (let i = 0; i < H.w; i++) g.v(H.x0 + i * H.s, H.e[j * H.w + i], H.z0 + j * H.s, 0, 1, 0, i, j, (i * 7 + j * 3) % 5 < 2 ? a : b); for (let j = 0; j < H.h - 1; j++) for (let i = 0; i < H.w - 1; i++) { const k = j * H.w + i; g.i.push(k, k + H.w, k + 1, k + 1, k + H.w, k + H.w + 1); } const q = g.geo(); q.computeVertexNormals(); scene.add(new THREE.Mesh(q, patch(S({}), { ground: 1 }))); }
  // tetrapods along the drive
  const rocks = (() => { const g = new GB(), cc = C('#9b9486'), d = new THREE.Object3D(); for (const [x, y, z] of [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]]) { const n = new THREE.Vector3(x, y, z).normalize(), c = new THREE.CylinderGeometry(.2, .42, 1.3, 5).translate(0, .6, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)), k = g.p.length / 3, P = c.attributes.position, Q = c.attributes.normal; for (let i = 0; i < P.count; i++) g.v(P.getX(i), P.getY(i), P.getZ(i), Q.getX(i), Q.getY(i), Q.getZ(i), 0, 0, cc); for (const i of c.index.array) g.i.push(k + i); } const m = new THREE.InstancedMesh(g.geo(), S({ roughness: .95 }), 1400); m.frustumCulled = false; m.count = 0; scene.add(m); return { m, set(x, z) { let n = 0; for (const q of tet) { if (n >= 1400) break; const dx = q[0] - x, dz = q[2] - z; if (dx * dx + dz * dz > 25000) continue; d.position.set(...q); d.rotation.set(q[0] * 3, q[2] * 5, q[1] * 7); d.updateMatrix(); m.setMatrixAt(n++, d.matrix); } m.count = n; m.instanceMatrix.needsUpdate = true; } }; })();
  // sea
  const wn = TX.waterNormal(); wn.repeat.set(420, 420); const wM = new THREE.MeshStandardMaterial({ color: '#2c3f42', roughness: .16, metalness: .25, normalMap: wn, normalScale: new THREE.Vector2(.55, .55) }), w = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), wM); w.position.set(-6900, -3.3, 0); scene.add(w);

  // ---------- details near the car
  for (const e of net.E) if (!e.deck) { const m = net.at(e, e.L / 2), n = Math.max(1, Math.ceil(e.L / 110)); for (let i = 0; i < n; i++) { const q = net.at(e, e.L * (i + .5) / n), k = Math.floor(q.x / FINE) + ',' + Math.floor(q.z / FINE); if (!fine.has(k)) fine.set(k, { b: [], e: [], x: (Math.floor(q.x / FINE) + .5) * FINE, z: (Math.floor(q.z / FINE) + .5) * FINE, on: null }); fine.get(k).e.push([e, e.L * i / n, e.L * (i + 1) / n]); } }
  function* detail(cell) {
    const st = store(1e6), g = (m) => st.gb(m, 0, 0); let ops = 0;
    for (const [e, a, b] of cell.e) { mark(g('paint'), e, a, b); if (++ops % 4 === 0) yield; }
    for (const b of cell.b) { house(g, b); if (++ops % 3 === 0) yield; }
    const out = []; for (const q of st.c.values()) if (q.i.length) { out.push(mesh(q)); yield; } return out;
  }
  const mk = C('#e8e4da'), yl = C('#e8b21c'), strip = (g, e, s0, s1, d0, d1, c, y = .035) => { const n = Math.max(1, Math.ceil((s1 - s0) / 3)); for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, P = (s, d) => { const o = net.at(e, s, d); return [o.x, y, o.z]; }; g.quad(P(a, d0), P(a, d1), P(b, d1), P(b, d0), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], c); } };
  function mark(g, e, a, b) {
    const w = e.w / 2, t0 = e.t[0], t1 = e.L - e.t[1], big = e.c <= 2, z0 = big && net.inc[e.a].length > 2 && t1 - t0 > 16, z1 = big && net.inc[e.b].length > 2 && t1 - t0 > 16, lo = t0 + (z0 ? 5 : 0), hi = t1 - (z1 ? 5 : 0), A = Math.max(a, lo), B = Math.min(b, hi);
    if (big && B > A) { const n = net.lanes(e).length, tot = e.o ? n : n * 2, cen = e.o ? -1 : n; for (let i = 1; i < tot; i++) { const d = -w + i * e.w / tot; if (i === cen) { strip(g, e, A, B, d - .16, d - .06, yl); strip(g, e, A, B, d + .06, d + .16, yl); } else for (let s = Math.ceil(A / 8) * 8; s < B - 1; s += 8) strip(g, e, s, Math.min(B, s + 3), d - .06, d + .06, mk); } if (e.c <= 1 && e.L > 30) { strip(g, e, A, B, -w + .28, -w + .4, mk); strip(g, e, A, B, w - .4, w - .28, e.o ? yl : mk); } }
    const zebra = (s, inn, mid) => { for (let d = -w + .5; d < w - .5; d += 1.1) strip(g, e, s, s + 3, d, d + .58, mk, .04); if (inn != null) strip(g, e, inn, inn + .35, mid ? (inn > s ? 0 : -w + .3) : -w + .3, mid ? (inn > s ? w - .3 : 0) : w - .3, mk, .04); };
    if (z0 && a <= t0 + 1 && b > t0 + 1) zebra(t0 + .6, e.o ? null : t0 + 4.6, 1); if (z1 && a < t1 - 2 && b >= t1 - 2) zebra(t1 - 3.6, t1 - 5, !e.o);
  }
  function house(g, b) {
    const { p, st, h, gH, fl, top, lite, cx, cz, c, f } = b, q0 = TX.rng(b.seed), pk = a => a[Math.floor(q0() * a.length)], tr = g('trim'); if (b.kind) return AR.dress(g, b, net);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 1.2) continue; const dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, nx = -dz, nz = dx, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2, face = f.has(i);
      if (!b.tiled && l > 1.5) tr.box(mx - nx * .1, top + .42, mz - nz * .1, l / 2, .45, .1, dx, dz, lite, .25, false);
      if (!face) continue;
      g('ao').quad([a[0], .185, a[1]], [a[0] + nx * 1.5, .185, a[1] + nz * 1.5], [q[0] + nx * 1.5, .185, q[1] + nz * 1.5], [q[0], .185, q[1]], [0, 1, 0], [0, 0, 0, 1, 1, 1, 1, 0], W); if (l < 2.4 || h < 5) continue;
      if (st === 'deco') {
        for (let k = 1; k <= fl; k++) { const y = gH + k * (h - gH) / fl - .62; if (y < h) tr.box(mx + nx * .32, y, mz + nz * .32, l / 2 + .3, .07, .36, dx, dz, lite); }
        if (l > 9) { const nB = l > 20 ? 2 : 1; for (let k = 0; k < nB; k++) { const t = nB === 2 ? (k ? .8 : .2) : .5, bx = a[0] + dx * l * t, bz = a[1] + dz * l * t, a0 = Math.atan2(nz, nx); for (let y0 = gH, j = 0; j < fl; j++) { const y = y0 + j * (h - gH) / fl; tr.lathe(bx, bz, [[.2, y - .12], [1.75, y - .12], [1.75, y + .95], [1.62, y + .95], [1.62, y]], 10, lite, a0 - 1.57, a0 + 1.57); } tr.box(bx + nx * .4, top + 1.3, bz + nz * .4, 1.5, 1.5, .5, dx, dz, lite); } }
      } else if (st === 'fort') { for (const [y, s] of [[gH + .1, .34], [h - .3, .62], [gH + (h - gH) * .5, .26]]) tr.box(mx + nx * s / 2, y, mz + nz * s / 2, l / 2 + s, .2, s, dx, dz, lite); if (l > 12) for (let t = 6; t < l - 3; t += 6.4) tr.box(a[0] + dx * t + nx * .18, h / 2 + 1, a[1] + dz * t + nz * .18, .28, h / 2 - 1, .3, dx, dz, lite); }
      else if (st === 'old') { for (let k = 1; k <= fl; k++) { const y = gH + (k - 1) * (h - gH) / fl; tr.box(mx + nx * .45, y, mz + nz * .45, l / 2, .08, .5, dx, dz, C('#7a5c44')); tr.box(mx + nx * .92, y + .85, mz + nz * .92, l / 2, .035, .03, dx, dz, C('#5b4433')); } }
      if ((st === 'old' || st === 'fort' && l > 5) && q0() < (st === 'old' ? .7 : .4)) { const aw = pk(tarp), w = 1.7; tr.quad([a[0], 3.3, a[1]], [a[0] + nx * w, 2.75, a[1] + nz * w], [q[0] + nx * w, 2.75, q[1] + nz * w], [q[0], 3.3, q[1]], [0, 1, 0], [0, 0, .3, 0, .3, 2, 0, 2], aw); }
      if (st !== 'glass' && q0() < .85) for (let k = 0; k < l / 5; k++) { const t = q0() * l, y = Math.floor(q0() * fl); tr.box(a[0] + dx * t + nx * .3, gH + y * 3.3 + 1, a[1] + dz * t + nz * .3, .42, .28, .28, dx, dz, acC); }
      if (st === 'old' && q0() < .6) for (let k = 0; k < l / 3; k++) { const t = q0() * l, y = gH + Math.floor(q0() * fl) * 3.3 + 1.1; tr.quad([a[0] + dx * t + nx * .97, y - .6, a[1] + dz * t + nz * .97], [a[0] + dx * (t + .6) + nx * .97, y - .6, a[1] + dz * (t + .6) + nz * .97], [a[0] + dx * (t + .6) + nx * .97, y, a[1] + dz * (t + .6) + nz * .97], [a[0] + dx * t + nx * .97, y, a[1] + dz * t + nz * .97], [nx, 0, nz], [0, 0, .1, 0, .1, .1, 0, .1], C(pk(['#c23b4a', '#e8e2d0', '#2d6ca2', '#e0a030', '#3f8f63', '#7a3f8a']))); }
    }
    if (!b.tiled && b.A > 90) { const k = 1 + Math.floor(q0() * 3); for (let i = 0; i < k; i++) tr.lathe(cx + (q0() - .5) * 5, cz + (q0() - .5) * 5, [[.75, top + .1], [.75, top + 1.7], [.3, top + 1.95], [0, top + 1.95]], 9, black); if (q0() < .6) tr.box(cx + 3, top + 1.4, cz - 2, 2, 1.4, 1.7, 1, 0, c); if (q0() < .22) tr.box(cx - 2, top + 1.2, cz + 2, 3, .06, 2.4, .8, .6, pk(tarp)); }
  }
  const cells = [...fine.values()]; let job = null, jc = null;
  const work = (x, z, ms, R = 250) => { // spend at most ms on building or dropping details
    const t0 = performance.now(); while (performance.now() - t0 < ms) {
      if (!job) { let b = null, bd = R; for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z); if (!c.on && d < bd) { bd = d; b = c; } else if (c.on && d > R + 110) { for (const m of c.on) { scene.remove(m); m.geometry.dispose(); } c.on = null; } } if (!b) return true; job = detail(b); jc = b; }
      const q = job.next(); if (q.done) { jc.on = q.value; job = null; }
    } return false; };
  return {
    M, S, AR, LM, fly, posters, wall, rocks, work, base: cull, cells,
    cullTo(x, z) { rocks.set(x, z); }, // the fixed pieces check their own distance, in batch.js
    tick(t) { wn.offset.set(t * .006, t * .004); }
  };
}
