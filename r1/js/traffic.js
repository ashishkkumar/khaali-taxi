// Traffic that lives on the street network: keeps left, stops at signals, turns at junctions and gives way.
import * as THREE from 'three';
import { TYPES, fleetMats, finish } from './vehicles.js';
import { blob } from './cars.js';
import { simplify, trio, flush, SEEN } from './lod.js';
import { signal } from './scenery.js';
import { makeHabits } from './habits.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), R = Math.random;
const MIX = [['taxi', 11], ['cab', 13], ['hatch', 10], ['sedan', 9], ['suv', 9], ['bus', 4], ['double', 2], ['tempo', 4], ['bike', 6], ['dJ', 3], ['dB', 3], ['dG', 3], ['activa', 7], ['cart', 2]];
const TWO = { bike: 1, dJ: 1, dB: 1, dG: 1, activa: 1 }, BIG = { bus: 1, double: 1 }, MASS = { bus: 9, double: 11, tempo: 2.4, sedan: 1.15, suv: 1.4, bike: .16, dJ: .16, dB: .16, dG: .16, activa: .16, cart: .3 };
const PACE = { bus: .68, double: .64, tempo: .85, cart: .18, bike: 1.15, dJ: 1.35, dB: 1.35, dG: 1.35, activa: 1 }, LIM = [12.5, 11.5, 9.5, 6.2, 4.5];

// two pieces of the same material as one
const join = (a, b) => { if (!b) return a; const g = new THREE.BufferGeometry(), n = a.attributes.position.count; for (const k in a.attributes) { const p = a.attributes[k], q = b.attributes[k], d = new p.array.constructor(p.array.length + q.array.length); d.set(p.array); d.set(q.array, p.array.length); g.setAttribute(k, new THREE.BufferAttribute(d, p.itemSize, p.normalized)); } g.setIndex([...a.index.array, ...Array.from(b.index.array, i => i + n)]); return g; };

export function makeTraffic(scene, net, D, life = {}) {
  const TM = fleetMats(), BL = blob(), dm = new THREE.Object3D(), kinds = [], info = {}, fleet = [], lanes = net.lanes;
  for (const [k, n] of MIX) {
    // three versions: full detail close by, a simpler one further off, and the simple one again for reflections of close vehicles
    const v = TYPES[k](), half = new Float32Array(n * 2).map((_, i) => i % 2 ? v.w / 2 : v.len / 2), parts = [[v.P.geo(), TM.paint(v.whl, v.door), 1], [finish(v.d), TM.detail, 1]]; if (v.G) parts.push([v.G.geo(), TM.glass(v.win), 0]); const wink = v.B?.geo(); if (v.L) parts.push([join(v.L.geo(), wink), TM.light, 0]); if (v.sign) parts.push([v.sign.geo, TM.board(v.sign), 0]);
    const small = !!TWO[k], cell = small ? .1 : BIG[k] ? .2 : .13, li = v.G ? 3 : 2, low = parts.map(([g], i) => v.sign && i === parts.length - 1 ? g : v.L && i === li ? join(simplify(v.L.geo(), cell), wink) : simplify(g, i === 1 ? cell * 1.15 : cell));
    const kind = trio(scene, parts, n, low, () => ({ fx: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), half_: new THREE.InstancedBufferAttribute(half, 2) }), small ? .02 : .07); for (const g of [kind.near, kind.far, kind.dist, kind.proxy]) g.ms[0].setColorAt(0, v.tint[0]);
    { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(v.w * 1.75, v.len * 1.4).rotateX(-Math.PI / 2).translate(0, .05, 0), BL, n); m.frustumCulled = false; m.layers.set(SEEN); m.count = 0; scene.add(m); kind.blob = { ms: [m], n: 0 }; } kinds.push(kind); info[k] = [Math.round(kind.near.tris), Math.round(kind.far.tris)];
    for (let i = 0; i < n; i++) fleet.push({ kind, tint: v.tint[i % v.tint.length], uid: k + i, id: fleet.length, k, i, two: !!TWO[k], big: !!BIG[k], shirt: v.shirt, pil: k === 'activa' && i % 2 === 0 ? (i % 4 ? 'kameez' : 'sari') : k === 'bike' && i % 3 === 0 ? 'rider' : null, len: v.len, w: v.w, m: MASS[k] || .95, on: false });
  }
  const hide = c => { c.on = false; };
  // hand every visible vehicle a slot in the right version, packed so nothing unused is drawn
  const fru = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(); let shown = 0;
  const slot = (g, c, M, b) => { const i = g.n++; for (const m of g.ms) m.setMatrixAt(i, M); if (!g.at) return; g.ms[0].setColorAt(i, c.tint); g.at.fx.setXYZW(i, c.df, c.dr, c.brk, b); };
  const draw = (cam, time, far) => { shown = 0; for (const k of kinds) k.near.n = k.far.n = k.dist.n = k.proxy.n = k.blob.n = 0; fru.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const cx = cam.position.x, cz = cam.position.z;
    for (const c of fleet) { if (!c.on || !c.M || c.cut) continue; const d = Math.hypot(c.X - cx, c.Z - cz); ball.center.set(c.X, c.y + 1, c.Z); ball.radius = c.len / 2 + 1.5; const see = fru.intersectsSphere(ball); if (!see && d > 26) continue; const lim = far * (c.big ? 1.5 : c.two ? .7 : 1), K = c.kind; c.lod = d < (c.lod ? lim + 4 : lim - 4); const b = H.lamps(c, time); shown++;
      if (see) { slot(K.blob, c, c.M, b); slot(c.lod ? K.near : d < 92 ? K.far : K.dist, c, c.M, b); } if (c.lod || !see) slot(K.proxy, c, c.M, b); }
    for (const k of kinds) for (const g of [k.near, k.far, k.dist, k.proxy, k.blob]) flush(g); };

  // roads a vehicle may use, and which way
  const open = (c, e) => e.deck ? !e.x && !c.two && c.k !== 'cart' : e.c <= 3 && !(c.big && e.c > 2) && !(c.k === 'cart' && e.c < 2) && !(e.c === 3 && e.w < 6);
  const starts = e => e.o ? [1] : [1, -1]; // directions of travel
  const T = (e, dir, u) => dir > 0 ? u : e.L - u; // u: metres travelled along this road
  const t0 = (e, dir) => dir > 0 ? e.t[0] : e.t[1], t1 = (e, dir) => e.L - (dir > 0 ? e.t[1] : e.t[0]);
  const pose = (e, dir, u, d) => { const q = net.at(e, T(e, dir, u), d * dir); q.tx *= dir; q.tz *= dir; return q; };
  const choose = (c, e, dir) => { // next road at the far junction, mostly straight on
    const node = dir > 0 ? e.b : e.a, me = pose(e, dir, e.L - .5, 0), out = []; for (const [k, end] of net.inc[node]) { const n = net.E[k]; if (n === e || !open(c, n) || n.o && end === 1) continue; const nd = end ? -1 : 1, q = pose(n, nd, Math.min(6, n.L / 2), 0), f = q.tx * me.tx + q.tz * me.tz; if (f < -.75) continue; out.push([n, nd, (f + 1.05) ** 2 * (3.5 - n.c * .8) * (n.L < 12 && net.inc[nd > 0 ? n.b : n.a].length < 2 ? .1 : 1)]); }
    if (!out.length) return null; let s = out.reduce((a, o) => a + o[2], 0) * R(); for (const o of out) if ((s -= o[2]) <= 0) return o; return out[0]; };
  const laneFor = (c, e, near) => { const L = lanes(e); if (near == null) return L[c.big || c.k === 'tempo' || c.k === 'cart' ? 0 : Math.floor(R() * L.length)]; let b = L[0]; for (const l of L) if (Math.abs(l - near) < Math.abs(b - near)) b = l; return b; };
  const put = (c, e, dir, u) => { Object.assign(c, { on: true, e, dir, u, d: laneFor(c, e), nx: null, J: null, aside: 0, v: 0, tv: 0, ox: 0, oz: 0, oa: 0, vx: 0, vz: 0, va: 0, cr: 0, df: 0, dr: 0, sp: 0, wob: 0, stuck: 0, ghost: 0, horn: 0, leap: 0, ph: 0, hitT: -9, gate: 0, ot: R() * 4, jg: null, pace: (PACE[c.k] || 1) * (.86 + R() * .28), mood: R() }); c.pushy = c.two ? c.mood > .3 : !c.big && c.mood > .52 && c.k !== 'tempo' && c.k !== 'cart'; if (c.pushy && !c.two) c.pace *= 1.14; c.want = c.d; H.fresh(c); locate(c); c.v = LIM[e.c] * c.pace * .7; };
  function locate(c) {
    if (c.gate) { const q = pose(c.e, c.dir, c.e.L, c.d); c.x = q.x + q.tx * c.gate; c.z = q.z + q.tz * c.gate; c.y = q.y; c.a = Math.atan2(q.tx, q.tz); c.sl = 0; }
    else if (c.J) { const { p, u, L } = c.J, k = clamp(u / L, 0, 1), i = 1 - k, a = i * i * i, b = 3 * i * i * k, d = 3 * i * k * k, f = k * k * k; c.x = a * p[0] + b * p[2] + d * p[4] + f * p[6]; c.z = a * p[1] + b * p[3] + d * p[5] + f * p[7]; const tx = i * i * (p[2] - p[0]) + 2 * i * k * (p[4] - p[2]) + k * k * (p[6] - p[4]), tz = i * i * (p[3] - p[1]) + 2 * i * k * (p[5] - p[3]) + k * k * (p[7] - p[5]); if (Math.abs(tx) + Math.abs(tz) > 1e-4) c.a = Math.atan2(tx, tz); c.y = c.J.y0 + (c.J.y1 - c.J.y0) * k; c.sl = 0; }
    else { const q = pose(c.e, c.dir, c.u, c.d); c.x = q.x; c.z = q.z; c.y = q.y; const w = Math.atan2(q.tx, q.tz) - (c.steer || 0); c.a = w; if (c.e.hump) { const h = Math.abs(T(c.e, c.dir, c.u) - c.e.hump); if (h < 1.25) c.y += .1 * Math.cos(h / 1.25 * Math.PI / 2) ** 2; } if (c.e.deck) { const q2 = pose(c.e, c.dir, Math.min(c.e.L, c.u + 3), 0); c.sl = (q2.y - q.y) / 3; } else c.sl = 0; }
    c.fx = Math.sin(c.a); c.fz = Math.cos(c.a); c.X = c.x + c.ox; c.Z = c.z + c.oz;
  }
  const enter = c => { // swing into the junction
    const [n, nd] = c.nx, a = pose(c.e, c.dir, t1(c.e, c.dir), c.d), nl = laneFor(c, n, c.d), u0 = Math.min(t0(n, nd), n.L * .5), b = pose(n, nd, u0, nl), l = Math.hypot(b.x - a.x, b.z - a.z), k = l * .42; c.J = { p: [a.x, a.z, a.x + a.tx * k, a.z + a.tz * k, b.x - b.tx * k, b.z - b.tz * k, b.x, b.z], L: Math.max(.5, l * (1.02 + .12 * (1 - (a.tx * b.tx + a.tz * b.tz)))), u: 0, y0: a.y, y1: b.y, turn: a.tx * b.tx + a.tz * b.tz, u0, nl }; };
  const spots = net.E.filter(e => e.L > 26 && (e.c <= 3 || e.deck && !e.x));
  function spawn(c, P, first) {
    if (Math.hypot(P.x - lx, P.z - lz) > 40 || !local.length) { lx = P.x; lz = P.z; local.length = 0; let sum = 0; for (const e of spots) { const m = e.m >> 1, d = Math.min(...[0, m, e.m].map(i => Math.hypot(e.S[i * 5] - lx, e.S[i * 5 + 1] - lz))); if (d > 215) continue; sum += Math.min(e.L, 200) * [3.4, 3, 2.1, .62, .3][e.deck ? 2 : e.c] * (d < 90 ? 1.6 : 1); local.push([sum, e]); } }
    if (!local.length) return false; for (let tries = 0; tries < 16; tries++) { const w = R() * local.at(-1)[0], e = local.find(q => q[0] >= w)[1]; if (!open(c, e)) continue; const dir = starts(e)[Math.floor(R() * starts(e).length)], u = t0(e, dir) + R() * Math.max(1, t1(e, dir) - t0(e, dir) - 14), q = pose(e, dir, u, 0), dx = q.x - P.x, dz = q.z - P.z, D_ = Math.hypot(dx, dz), ahead = (dx * P.cfx + dz * P.cfz) / (D_ || 1); if (D_ > 215 || D_ < (first ? 20 : ahead > .35 ? 135 : 60)) continue; const d = laneFor(c, e); let ok = true; for (const o of fleet) if (o.on && Math.hypot(o.x - q.x, o.z - q.z) < (o.len + c.len) / 2 + 5) { ok = false; break; } if (!ok) continue; put(c, e, dir, u); c.d = c.want = d; locate(c); return true; } return false; }

  const free = (c, w, P, skip) => { const rx = -c.fz, rz = c.fx, lat = w - c.d, wide = c.two ? .35 : .55; for (const o of [...near, P]) { if (o === c || o === skip) continue; const me = o === P, dx = (me ? P.x : o.X) - c.X, dz = (me ? P.z : o.Z) - c.Z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue; const f = dx * c.fx + dz * c.fz, s = dx * rx + dz * rz, len = (me ? 3.9 : o.len) / 2 + c.len / 2, v = me ? P.vx * c.fx + P.vz * c.fz : o.v * (o.fx * c.fx + o.fz * c.fz); if (Math.abs(s - lat) < (me ? .75 : o.w / 2) + c.w / 2 + wide && f > -len - 2 - Math.max(0, v - c.v) * 1.5 && f < len + 3 + Math.max(0, c.v - v) * 1.6) return false; } return true; };
  let eye = null, count = 54, clock = 0, lx = 1e9, lz = 1e9; const local = []; const near = [], H = makeHabits({ scene, net, near, fleet, lanes, pose, t0, t1, free, put, LIM, ...life });
  return {
    fleet, info, draw, get shown() { return shown; }, hide, put, locate, set count(n) { count = n; }, get count() { return count; }, H, clear() { for (const c of fleet) hide(c); H.rest(); },
    fill(P, first) { const free = fleet.filter(c => !c.on); let on = fleet.length - free.length; for (let i = 0; on < count && free.length && i < (first ? 300 : 3); i++) { const k = Math.floor(R() * free.length); if (spawn(free[k], P, first)) { free.splice(k, 1); on++; } } },
    update(dt, time, P, cb) {
      clock = time; eye = P; this.fill(P, false); near.length = 0; for (const c of fleet) if (c.on) { const d = Math.hypot(c.X - P.x, c.Z - P.z); if (d > 240 || d > 130 && (c.X - P.x) * P.cfx + (c.Z - P.z) * P.cfz < 0) { hide(c); continue; } c.pd = d; near.push(c); } H.tick(dt, time, P, cb);
      for (const c of near) {
        // how fast would I like to go?
        const e = c.e, end = t1(e, c.dir), left = end - c.u, gi = c.dir > 0 ? 1 : 0; let tv = c.gate ? 9 : (e.deck ? 11 : LIM[e.c]) * c.pace; if (c.J) tv = Math.min(tv, c.J.turn > .85 ? 8.5 : c.J.turn > .3 ? 6 : 4.6);
        if (!c.J && !c.gate) {
          if (!c.nx && left < 45) { const node = D.nodes[c.dir > 0 ? e.b : e.a]; c.nx = node[2] ? 'gate' : choose(c, e, c.dir) || 'end'; if (Array.isArray(c.nx) && lanes(e).length > 1) { const a = pose(e, c.dir, e.L - 1, 0), b = pose(c.nx[0], c.nx[1], Math.min(8, c.nx[0].L), 0), t = -a.tz * b.tx + a.tx * b.tz, L = lanes(e); if (t < -.5) c.want = L[0]; else if (t > .5 && !c.big) c.want = L.at(-1); } }
          if (Array.isArray(c.nx) && left < 30) { const q = pose(c.nx[0], c.nx[1], Math.min(6, c.nx[0].L), 0), f = q.tx * c.fx + q.tz * c.fz; if (f < .8) tv = Math.min(tv, 4.5 + left * .3); const g = e.g[gi]; if (g >= 0) { const s = signal(g, time), stop = left - 6 - c.len / 2; if (s < 2 && stop > -1.5 && !(s === 1 && stop < c.v * .9) && !(c.two && c.mood > .82)) tv = Math.min(tv, Math.max(0, stop * .75)); } }
        }
        // who is in front of me?
        let block = null, bg = 99; if (c.ghost > 0) c.ghost -= dt; const look = 5 + c.v * 1.5 + c.len / 2;
        for (const o of near) { if (o === c) continue; const dx = o.X - c.X, dz = o.Z - c.Z; if (Math.abs(dx) > 26 || Math.abs(dz) > 26 || Math.abs(o.y - c.y) > 2.5) continue; const f = dx * c.fx + dz * c.fz; if (f < .2 || f > look + o.len / 2) continue; const la = Math.abs(-dx * c.fz + dz * c.fx), h = c.fx * o.fx + c.fz * o.fz, ow = Math.abs(h) * o.w / 2 + Math.sqrt(1 - Math.min(1, h * h)) * o.len / 2; if (la > c.w / 2 + ow + .22) continue; if (h < -.45) continue; if (Math.abs(h) <= .55 && (c.ghost > 0 || o.v > 1 && o.id > c.id && f > 5)) continue; if (c.ghost > 0 && o.v < .3) continue; const gap = f - c.len / 2 - (Math.abs(h) * o.len / 2 + (1 - Math.abs(h)) * o.w / 2); if (gap < bg) { bg = gap; block = o; } }
        if (P.on) { const dx = P.x - c.X, dz = P.z - c.Z, f = dx * c.fx + dz * c.fz; if (f > 0 && f < look + 4 && Math.abs((P.y || 0) - c.y) < 2.5) { const la = Math.abs(-dx * c.fz + dz * c.fx), h = Math.sin(P.a) * c.fx + Math.cos(P.a) * c.fz, ow = Math.abs(h) * .75 + Math.sqrt(1 - Math.min(1, h * h)) * 1.95; if (la < c.w / 2 + ow + .25) { const gap = f - c.len / 2 - (Math.abs(h) * 1.95 + (1 - Math.abs(h)) * .75); if (gap < bg) { bg = gap; block = P; } } } }
        // the impatient ones go round, and do not leave much room
        if (c.ot > 0) c.ot -= dt; if (c.pushy && !c.job && c.rd <= 0 && block && !c.J && !c.gate && c.ot <= 0 && c.v > 3 && left > 42 && bg < 15) { const bs = block === P ? P.vx * c.fx + P.vz * c.fz : block.v; if (bs < tv * .82) { const L = lanes(e), i = L.indexOf(c.want), tries = i < 0 ? [L[0]] : R() < .75 ? [L[i + 1], L[i - 1]] : [L[i - 1], L[i + 1]]; if (c.two && L.length > 1 && i >= 0) tries.unshift((L[i] + (L[i + 1] ?? L[i - 1])) / 2); for (const w of tries) if (w !== undefined && free(c, w, P)) { c.want = w; c.ot = 3 + R() * 4; break; } } }
        if (block) { const bv = Math.max(0, block === P ? (P.vx * c.fx + P.vz * c.fz) : block.v * Math.max(0, block.fx * c.fx + block.fz * c.fz)); tv = Math.min(tv, Math.max(0, bv * .95 + (bg - 1.6) * .8)); if (block === P && bv < 1 && c.v < 1.2) { c.horn += dt; if (c.horn > 2.6 + c.mood * 3) { c.horn = R(); cb.honk(c); if (c.mood > .5) c.mad = 2; c.fl = .8; const L = lanes(c.e); if (!c.J && L.length > 1) c.want = L[(L.indexOf(c.want) + 1) % L.length] ?? L[0]; } } else if (block !== P && !c.J && !c.gate && !c.job && c.rd <= 0 && c.v < 3 && bg < 7 && R() < dt * .5) { const L = lanes(c.e), i = L.indexOf(c.want), k = i + (R() < .5 ? -1 : 1); if (k >= 0 && k < L.length && !(c.big && k > 1)) c.want = L[k]; } }
        if (e.hump && !c.J && !c.gate) { const h = T(e, c.dir, e.hump) - c.u; if (h > -1.5 && h < 10) tv = Math.min(tv, 3.2 + Math.max(0, h) * .55); } if (c.aside > 0) { c.aside -= dt; tv = Math.min(tv, 1.8); } if (c.cr > 0) { c.cr -= dt; tv = 0; }
        tv = H.think(c, e, left, tv, block, bg, dt, time, P, cb); const ov = c.v; c.v = Math.max(0, c.v + clamp(tv - c.v, -10 * dt, 3.2 * dt)); c.brk = c.v < ov - .02 || c.v < .4 ? 1 : 0; const red = !c.J && Array.isArray(c.nx) && e.g[gi] >= 0 && signal(e.g[gi], time) < 2; if (c.v < .25 && !red && c.cr <= 0 && block !== P && !c.halt) { c.stuck += dt * (block?.halt ? .3 : 1); if (c.stuck > 5) { c.ghost = 2.6; c.stuck = 0; } } else c.stuck = Math.max(0, c.stuck - dt * 2);
        // move
        const step = c.v * dt; if (c.gate) { c.gate += step; if (c.gate > 100) { hide(c); continue; } }
        else if (c.J) { c.J.u += step; if (c.J.u >= c.J.L) { const [n, nd] = c.nx, over = c.J.u - c.J.L; c.e = n; c.dir = nd; c.u = c.J.u0 + over; c.d = c.want = c.go = c.J.nl; c.J = null; c.nx = null; c.steer = 0; } }
        else { c.u += step; const od = c.d; c.d += clamp((H.side(c) + (c.two ? Math.sin(time * .9 + c.id) * .3 : Math.sin(time * .5 + c.id * 2) * .08) - c.d) * 1.4, -1.6, 1.6) * Math.min(1, Math.max(c.halt ? 0 : c.aside > 0 || c.rd > 0 || c.job ? Math.min(.55, (c.rd > 0 ? .4 : .15) + c.v) : 0, c.v / 4)) * dt; c.steer = clamp((c.d - od) / Math.max(dt * Math.max(c.v, 3), .01), -.3, .3); if (c.u >= end) { if (Array.isArray(c.nx)) enter(c); else if (c.nx === 'gate') { if (c.u >= e.L) { c.gate = .01; } } else { hide(c); continue; } } }
        locate(c);
        // knocked aside: slide, then ease back into lane
        if (c.ox || c.oz || c.oa || c.vx || c.vz) { c.ox += c.vx * dt; c.oz += c.vz * dt; c.oa += c.va * dt; const k = Math.exp(-3.2 * dt); c.vx *= k; c.vz *= k; c.va *= k; if (c.cr <= 0) { const b = Math.exp(-Math.min(1.4, .3 + c.v * .2) * dt); c.ox *= b; c.oz *= b; c.oa *= b; if (Math.abs(c.ox) + Math.abs(c.oz) + Math.abs(c.oa) < .02) c.ox = c.oz = c.oa = c.vx = c.vz = 0; } const l = Math.hypot(c.ox, c.oz); if (l > 2.6) { c.ox *= 2.6 / l; c.oz *= 2.6 / l; } c.X = c.x + c.ox; c.Z = c.z + c.oz; } if (c.wob) c.wob = Math.max(0, c.wob - dt);
        const roll = c.wob ? Math.sin(time * 13) * .28 * Math.min(1, c.wob) : c.two && c.J ? clamp((1 - c.J.turn) * .12, 0, .16) * (c.v / 5) * -Math.sign((c.J.p[6] - c.J.p[0]) * c.fz - (c.J.p[7] - c.J.p[1]) * c.fx || 1) * -1 : 0;
        dm.position.set(c.X, c.y, c.Z); dm.rotation.set(-Math.atan(c.sl) + H.dip(c, (c.v - ov) / Math.max(dt, .001), dt), c.a + c.oa, roll, 'YXZ'); c.cut = Math.hypot(c.X - P.camx, c.Z - P.camz) < c.len / 2 + .5 && c.pd > 3; dm.updateMatrix(); (c.M || (c.M = new THREE.Matrix4())).copy(dm.matrix);
        if (c.two || c.k === 'cart') { seat(c, c.a + c.oa, roll); c.ph += c.v * dt * 3.6; }
        if (P.on && c.pd < c.len / 2 + 4 && Math.abs(c.y - (P.y || 0)) < 2) touch(c, P, time, cb);
      }
      return near;
    },
    reel() { near.length = 0; }, show(c, X, y, Z, a, time) { c.on = true; c.X = c.x = X; c.y = y; c.Z = c.z = Z; c.a = a; c.oa = 0; c.fx = Math.sin(a); c.fz = Math.cos(a); c.pd = Math.hypot(X - eye.x, Z - eye.z); c.cut = Math.hypot(X - eye.camx, Z - eye.camz) < c.len / 2 + .5 && c.pd > 3; near.push(c); dm.position.set(X, y, Z); dm.rotation.set(-Math.atan(c.sl || 0), a, 0, 'YXZ'); dm.updateMatrix(); (c.M || (c.M = new THREE.Matrix4())).copy(dm.matrix); if (c.two || c.k === 'cart') seat(c, a, 0); },
    riders(crowd, time) { for (const c of near) if (c.on && c.mx && (c.two || c.k === 'cart') && c.pd < 150) { const m = c.mx; if (c.two) { crowd.rider(c.uid, m[0], m[1], m[2], m[3], m[4], time, c.wob > 0 && c.wob < 1.5, 'rider', H.riderPose(c), 0, 0, c.shirt); if (c.pil) crowd.rider(c.uid + 'p', m[0] - Math.sin(m[3]) * .36, m[1] + .03, m[2] - Math.cos(m[3]) * .36, m[3], m[4], time, 0, c.pil); } else crowd.rider(c.uid, m[0], m[1], m[2], m[3], 0, time, 0, 'kurta', 10, 0, c.ph || .01); } H.cast(time, eye); }
  };
  function seat(c, ry, roll) { const zo = c.k === 'cart' ? 2.35 : c.k === 'activa' ? -.36 : -.28; c.mx = [c.X + Math.sin(ry) * zo, dm.position.y + (c.k === 'cart' ? 0 : c.k === 'activa' ? -.02 : -.06), c.Z + Math.cos(ry) * zo, ry, roll]; }
  // contact between the taxi (three circles) and a vehicle (a row of circles)
  function touch(c, P, time, cb) {
    const n = Math.max(1, Math.round(c.len / c.w)), r = c.w / 2 * .96, a = c.a + c.oa, fx = Math.sin(a), fz = Math.cos(a), px = Math.sin(P.a), pz = Math.cos(P.a); let best = null, bo = 0;
    for (let i = 0; i < n; i++) { const o = n > 1 ? (i / (n - 1) - .5) * (c.len - c.w) : 0, x = c.X + fx * o, z = c.Z + fz * o; for (const q of [1.22, 0, -1.22]) { const dx = P.x + px * q - x, dz = P.z + pz * q - z, d = Math.hypot(dx, dz) || .01, ov = r + .74 - d; if (ov > bo) { bo = ov; best = [dx / d, dz / d, q, x + dx / d * r, z + dz / d * r]; } } }
    if (!best) { const dx = c.X - P.x, dz = c.Z - P.z, al = dx * px + dz * pz, la = dx * pz - dz * px, cl = Math.abs(la) - .75 - c.w / 2; if (Math.abs(al) < c.len / 2 + 1 && cl < .42 && Math.abs(fx * px + fz * pz) > .9) cb.close?.(c, la); return; } cb.touch?.(c); const [nx, nz, q, hx, hz] = best, k = c.m / (c.m + 1), cvx = c.fx * c.v + c.vx, cvz = c.fz * c.v + c.vz, rel = (P.vx - cvx) * nx + (P.vz - cvz) * nz; P.x += nx * bo * k; P.z += nz * bo * k; c.ox -= nx * bo * (1 - k); c.oz -= nz * bo * (1 - k); c.X = c.x + c.ox; c.Z = c.z + c.oz;
    if (rel < 0) { const f = -rel, j = f * 1.15; P.vx += nx * j * k; P.vz += nz * j * k; c.vx -= nx * j * (1 - k); c.vz -= nz * j * (1 - k); const lev = px * nz - pz * nx; P.w += clamp(-lev * q * f * .05 * k, -1.6, 1.6); if (f > .8 && time - c.hitT > .5) { c.hitT = time; c.mad = 3.5; const hard = f > 3.5; if (c.two) c.wob = 1.8; else if (hard) { c.va += clamp((R() - .5) * f * .12 / c.m, -1.2, 1.2); const rear = (P.x - c.X) * fx + (P.z - c.Z) * fz < 0; if (!c.big) c[rear ? 'dr' : 'df'] = Math.min(1, c[rear ? 'dr' : 'df'] + f / 20); } if (hard) c.cr = Math.max(c.cr, 1.4 + R() * 1.2); cb.hit(c, f, q, hx, hz, -(nx * -pz + nz * px)); } }
  }
}
