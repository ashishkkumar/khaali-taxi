// Manners and errands. Every driver signals in their own way, and some have a reason to stop:
// buses for their stops, cabs for a raised hand, tempos to unload, delivery riders to stare at the phone.
import * as THREE from 'three';
import { GB, C } from './geo.js';

const R = Math.random, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const CAB = { cab: 1, taxi: 1 }, BUS = { bus: 1, double: 1 }, COUR = { dJ: 1, dB: 1, dG: 1 };
// where the driver sits: across (right-hand drive), up, along
const SEAT = { hatch: [-.38, -.21, -.02], cab: [-.38, -.21, -.02], sedan: [-.42, -.31, 0], suv: [-.46, -.15, -.02], taxi: [-.36, -.32, -.05], tempo: [-.46, .02, 1.2], bus: [-.95, .52, 4.45], double: [-.95, .42, 3.85] };
const KHAKI = C('#b49a68'), WHO = ['shirt', 'shirt', 'office', 'kurta', 'kameez'];
export const JOBS = { stop: 'at a bus stop', grab: 'after a raised hand', load: 'unloading', phone: 'looking at the phone', drop: 'dropping someone' };

export function makeHabits({ scene, net, near, fleet, lanes, pose, t0, t1, free, put, LIM, crowd, street }) {
  const S = { on: true, rivals: null, r0: 0, log: { stop: 0, grab: 0, load: 0, phone: 0, drop: 0, stolen: 0, saved: 0, round: 0, wave: 0, flash: 0 } }, stops = new Map(), walk = [], guests = [], away = [];
  for (const q of street?.stalls || []) if (q.solo === 5) { const dir = -q.sd; if (q.e.o && dir < 0) continue; if (!stops.has(q.e)) stops.set(q.e, []); stops.get(q.e).push({ dir, u: dir > 0 ? q.s : q.e.L - q.s, q }); }
  const bale = (() => { const g = new GB(); for (const [y, w, c] of [[.14, .36, '#c9a86a'], [.4, .3, '#8c2f4a']]) g.box(0, y, 0, w, .13, .22, 1, 0, C(c), .2); for (const x of [-.18, .18]) g.box(x, .15, 0, .015, .142, .228, 1, 0, C('#5a4326')); const m = new THREE.InstancedMesh(g.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 12); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return m; })(), dm = new THREE.Object3D();

  const fresh = c => { c.job = c.aim = null; c.halt = 0; c.jc = 3 + R() * (c.k === 'tempo' ? 10 : COUR[c.k] ? 18 : 70); c.ls = null; c.bl = 0; c.hold = 0; c.go = c.want; c.arm = 0; c.fl = 0; c.mad = 0; c.wv = 0; c.rd = 0; c.wr = 0; c.dp = 0; c.dpv = 0; c.rush = 0; c.kind_ = 0; const r = R(); c.sg = BUS[c.k] ? 'lamp' : CAB[c.k] || c.two ? r < .45 ? 'lamp' : r < .85 ? 'arm' : 'none' : r < .7 ? 'lamp' : r < .82 ? 'arm' : 'none'; c.fg = !BUS[c.k] && !c.two && R() < .05 ? R() < .5 ? -1 : 1 : 0; }; // fg: the indicator left on for a kilometre

  // ---- may someone stop here? Only where others can still get past, and never two together
  const room = (e, dir, u, c, P) => { if (e.deck || e.hump || u < t0(e, dir) + 9 || u > t1(e, dir) - 12) return false; if (near.reduce((n, o) => n + (o.job ? 1 : 0), 0) >= 7) return false; const s = dir > 0 ? u : e.L - u, q = pose(e, dir, u, -e.w / 2 + c.w / 2); if (P.on && Math.hypot(P.x - q.x, P.z - q.z) < 10) return false; for (const o of near) if (o !== c && o.job && o.job.e === e) { const so = o.job.dir > 0 ? o.job.u : e.L - o.job.u; if (Math.abs(so - s) < (e.w < 9 ? 48 : o.job.dir === dir ? 26 : 12)) return false; } return true; };
  const kerb = (c, e, out = 0) => -e.w / 2 + c.w / 2 + .16 + out;
  const start = (c, k, u, t, o = {}) => { c.job = { k, e: c.e, dir: c.dir, u, t, st: 0, off: null, side: kerb(c, c.e, o.out || 0), wait: 0, ...o }; S.log[k]++; return c.job; };
  const end = c => { const j = c.job; if (j?.men) j.men = 0; c.job = null; c.halt = 0; c.jc = c.k === 'tempo' ? 22 + R() * 25 : COUR[c.k] ? 18 + R() * 28 : 45 + R() * 80; };
  const door = c => { const x = c.w / 2 + .1, z = BUS[c.k] ? c.len / 2 - 1.05 : -.2; return [c.X + Math.cos(c.a) * x + Math.sin(c.a) * z, c.Z - Math.sin(c.a) * x + Math.cos(c.a) * z]; };
  const stroll = (p, x, z, then, v = 1.3) => { p.bx ??= p.x; p.bz ??= p.z; p.ba ??= p.a; walk.push({ p, x0: p.x, z0: p.z, x, z, t: 0, T: Math.max(.5, Math.hypot(x - p.x, z - p.z) / v), pose: p.pose, then }); p.pose = 0; p.v = 1.2; p.A = 1; p.a = Math.atan2(x - p.x, z - p.z); };
  const arriveJob = (c, j, cb) => { // the moment the wheels stop
    const [dx, dz] = door(c), n = pose(c.e, c.dir, Math.max(0, c.u - .5), -c.e.w / 2 - 1.5);
    if (j.k === 'stop') { cb.hiss?.(c); const F = (j.q.folk || []).filter(p => !p.off && !p.busy).slice(0, 1 + Math.floor(R() * 3)); F.forEach((p, i) => { p.busy = 1; setTimeoutSim(.5 + i * .8, () => stroll(p, dx, dz, () => { p.off = 1; away.push(p); })); }); if (guests.length < 10 && R() < .7) setTimeoutSim(.9 + F.length * .7, () => guest(c, dx, dz, 3)); }
    if (j.k === 'drop') setTimeoutSim(1.2, () => guest(c, dx, dz, 2));
    if (j.k === 'grab') { const h = j.h, L = S.rivals; if (L && L.hails.includes(h) && !by(h)) { const p = h.p; L.steal(h); S.log.stolen++; c.hired = 1; j.t = 1.2 + stepIn(p, dx, dz); cb.rival?.('lost', c); } else j.t = .5; }
  };
  const stepIn = (p, x, z) => { stroll(p, x, z, () => crowd.gone(p), 1.6); walk.at(-1).gone = 1; return walk.at(-1).T; };
  const guest = (c, x, z, far) => { if (!c.on || !c.halt) return; const q = pose(c.e, c.dir, clamp(c.u - far - R() * 3, 1, c.e.L - 1), -c.e.w / 2 - 1.15), p = crowd.still(x, z, 0, 0); guests.push(p); stroll(p, q.x, q.z, () => { p.pose = R() < .5 ? 2 : 0; p.a = Math.atan2(q.tx, q.tz) + (R() - .5) * 2; }); };
  const later = []; const setTimeoutSim = (t, f) => later.push({ t, f });

  // ---- a new errand, now and then
  const errand = (c, P) => {
    const e = c.e, end_ = t1(e, c.dir);
    if (BUS[c.k]) { for (const s of stops.get(e) || []) { const g = s.u - c.u; if (s.dir === c.dir && c.ls !== s && g > 16 && g < 75 && !s.q.gone) { c.ls = s; if (R() < .85 && room(e, c.dir, s.u, c, P)) start(c, 'stop', s.u, 6 + R() * 4, { q: s.q }); return; } } return; }
    if (c.jc > 0 || c.pd > 165 || e.c > 3) return; const g = 13 + c.v * 1.15 + R() * 20, u = c.u + g; if (u > end_ - 13) return;
    if (c.k === 'tempo') { if (e.w < (e.c < 2 ? 9 : 6.5) || !room(e, c.dir, u, c, P)) { c.jc = 3; return; } start(c, 'load', u, 24 + R() * 18, { out: .55, men: 2 }); }
    else if (COUR[c.k]) { if (e.w < 5.5 || !room(e, c.dir, u, c, P)) { c.jc = 3; return; } start(c, 'phone', u, 5 + R() * 5); }
    else if (CAB[c.k]) { if (e.w < 7 || !room(e, c.dir, u, c, P)) { c.jc = 4; return; } start(c, 'drop', u, 5.5 + R() * 2); }
  };
  // ---- the rival: about one raised hand in five is noticed by somebody else as well
  let look = 0; const scout = (dt, P, cb) => {
    if ((look -= dt) > 0) return; look = .3; const L = S.rivals; if (!L || !P.on || S.log.stolen >= 1 + .2 * (L.rides - S.r0)) return; for (const h of L.hails) { if (h.rival !== 1 || h.grp || !h.e) continue; const dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz); if (d > 112 || d < 34 || (dx * P.cfx + dz * P.cfz) < d * .55) continue; if (near.some(c => c.job?.k === 'grab' || c.aim)) return; const fair = Math.max(13, d * .42);
      const e = h.e, dir = -h.sd, u = Math.min(dir > 0 ? h.s : e.L - h.s, t1(e, dir) - 1); if (e.o && dir < 0 || e.deck || u < 4) { h.rival = 0; continue; } h.tries = (h.tries || 0) + 1; if (h.tries > 45) { h.rival = 0; continue; }
      let best = null, bg = 125; const from = net.inc[dir > 0 ? e.a : e.b]; // a cab on this road, or about to turn into it
      for (const c of near) { if (!CAB[c.k] || c.job || c.aim || c.J || c.gate || c.cr > 0 || c.rd > 0) continue; let g = 0; if (c.e === e && c.dir === dir) g = u - c.u; else if (c.e !== e && from.some(([k, end]) => net.E[k] === c.e && end === (c.dir > 0 ? 1 : 0))) g = c.e.L - c.u + u; if (g > fair && g < bg) { bg = g; best = c; } }
      if (!best && h.tries > 2) { const c = fleet.find(c => !c.on && CAB[c.k]), hid = (E, d, v) => { const q = pose(E, d, v, lanes(E)[0]), ax = q.x - P.x, az = q.z - P.z, D = Math.hypot(ax, az), f = ax * P.cfx + az * P.cfz; return D > (f > D * .52 ? 150 : 24) && !near.some(o => Math.hypot(o.X - q.x, o.Z - q.z) < 9); }, on = (E, d, v) => { put(c, E, d, v); c.d = c.want = c.go = lanes(E)[0]; c.pd = 60; best = c; };
        if (c) { for (const g of [45, 58, 72, 88]) if (!best && g > fair && u - g > 3 && hid(e, dir, u - g)) on(e, dir, u - g); for (const [k, end] of from) { const n = net.E[k], d = end ? 1 : -1; if (best || n === e || n.o && d < 0 || n.deck || n.c > 3 || n.L < 24 || n.w < 5) continue; for (const b of [16, 30, 45]) if (!best && u + b > fair && n.L - b > t0(n, d) + 2 && u + b < 120 && hid(n, d, n.L - b)) on(n, d, n.L - b); } } }
      if (best) { h.rival = 2; best.mood = Math.max(best.mood, .7); if (best.e === e) start(best, 'grab', u - .3, 5, { h }); else { best.nx = [e, dir]; best.aim = { h, u: u - .3, e, dir }; best.rush = 6; S.log.grab++; } best.fl = .9; cb.honk(best); cb.rival?.('seen', best); return; } } };

  // ---- each vehicle, each frame: returns the speed it should be doing
  const think = (c, e, left, tv, block, bg, dt, time, P, cb) => {
    if (c.jc > 0) c.jc -= dt; if (c.fl > 0) c.fl -= dt; if (c.mad > 0) c.mad -= dt; if (c.wv > 0) c.wv -= dt; if (c.rush > 0) { c.rush -= dt; if (!c.J) tv *= 1.18; }
    const pv = P.vx * c.fx + P.vz * c.fz, clearRoad = !c.J && !c.gate; let bl = 0, out = 0;
    if (c.job && (c.J || c.gate || c.e !== c.job.e || c.dir !== c.job.dir || c.cr > 0 && c.job.st === 0)) end(c);
    if (!c.job && !c.aim && S.on && clearRoad && c.cr <= 0 && left > 30 && c.rd <= 0 && (c.jt_ = (c.jt_ || 0) - dt) <= 0) { c.jt_ = .3; errand(c, P); }
    if (c.aim) { const m = c.aim; if (!S.on || !S.rivals?.hails.includes(m.h)) c.aim = null; else if (c.e === m.e && !c.J) { c.aim = null; if (!c.job && m.u - c.u > 5) { start(c, 'grab', m.u, 5, { h: m.h }); S.log.grab--; } } else if (c.e !== m.e && !c.J) { c.nx = [m.e, m.dir]; bl = -1; } }
    const j = c.job; if (j) {
      const g = j.u - c.u; if (j.st === 0) { if (!S.on || g < -2.5 || j.k === 'grab' && (!S.rivals?.hails.includes(j.h) || by(j.h))) { if (j.k === 'grab' && S.on) { if (c.pd < 26) { c.mad = 3; cb.honk(c); S.log.saved++; cb.rival?.('won', c); } } end(c); } else {
        if (j.k === 'grab' && g > 20) tv = Math.max(tv, Math.min(LIM[e.c] * 1.25, block ? tv : 99)); tv = Math.min(tv, Math.max(g > .25 ? .8 : 0, Math.sqrt(2 * 2.3 * Math.max(0, g - .2)))); if (g < 30 || BUS[c.k] && g < 42) { j.off = j.side; bl = -1; } if (g <= .35 && c.v < .9) { j.st = 1; c.halt = 1; arriveJob(c, j, cb); } else if (c.v < .3 && (j.wait += dt) > 7) end(c); } }
      else if (j.st === 1) { tv = 0; j.t -= dt; bl = j.k === 'phone' ? 0 : j.k === 'load' ? 2 : -1; if (j.t <= 0 || !S.on) { j.st = 2; j.t = BUS[c.k] ? 1 : 1.1; j.wait = 0; } }
      else { bl = 1; out = 1; j.t -= dt; j.wait += dt; tv = 0; if (j.t <= 0 && (BUS[c.k] || j.wait > 6 || free(c, c.want, P))) { const k = j.k; end(c); if (COUR[c.k]) c.rush = 9; if (k === 'grab') c.rush = 4; } } }
    else {
      // round something that is standing in the road, using the other side only when it is empty
      const stood = block && clearRoad && c.v < 4 && bg < 9 && left > (block === P ? 3 : 16) && c.k !== 'cart' && !e.deck && (block === P ? Math.hypot(P.vx, P.vz) < .6 : block.halt || block.cr > 0);
      const ph = Math.min(1, Math.abs(Math.sin(P.a) * c.fx + Math.cos(P.a) * c.fz)), pw = 2 * (ph * .75 + Math.sqrt(1 - ph * ph) * 1.95); // how wide the taxi stands from here
      if (block && (block === P ? stood && ph < .8 || stood && c.wr > 1 && left > 16 : block.halt) && c.rd <= 0) tv = Math.min(tv, Math.max(0, (bg - 3.3) * .8));
      if (stood && c.rd <= 0) { c.wr += dt; if (c.wr > (block === P ? left > 16 ? 2 : 17 : .5) + c.mood) { const rx = -c.fz, rz = c.fx, bd = c.d + (block === P ? (P.x - c.X) * rx + (P.z - c.Z) * rz : (block.X - c.X) * rx + (block.Z - c.Z) * rz), half = ((block === P ? pw : block.w) + c.w) / 2 + .5, lim = e.w / 2 - c.w / 2 - .12; let done = 0; for (const w of [bd + half, bd - half]) if (Math.abs(w) <= lim && free(c, w, P, block) && open(c, w, P)) { c.want = c.go = w; c.hold = 0; c.rd = 9; c.wr = 0; S.log.round++; done = 1; break; } if (!done) c.wr -= .4; } }
      // wedged against a badly parked taxi: after a good long wait, squeeze out sideways
      if (stood && block === P) { c.pt = (c.pt || 0) + dt; if (c.rd <= 0 && c.pt > (left > 16 ? 12 : 26)) { const pd = c.d - (P.x - c.X) * c.fz + (P.z - c.Z) * c.fx, half = (pw + c.w) / 2 + .45, lim = e.w / 2 - c.w / 2 - .05, w = [pd + half, pd - half].filter(w => Math.abs(w) <= lim && open(c, w, P)).sort((a, b) => Math.abs(a - c.d) - Math.abs(b - c.d))[0]; if (w !== undefined) { c.want = c.go = w; c.hold = 0; c.rd = 9; c.ghost = 6; c.pt = 0; S.log.round++; } else c.pt -= 3; } } else if (!block && c.v > 1) c.pt = 0; else if (!block) c.wr = 0;
      if (c.rd > 0) { c.rd -= dt; out = c.want > c.d + .2 ? 1 : 0; bl = c.want > c.d + .3 ? 1 : c.want < c.d - .3 ? -1 : 0; if (block && bg > .7 && (block === P || block.halt || block.cr > 0)) tv = Math.max(tv, .9); else tv = Math.min(tv, 5.5); const L = lanes(e); let h = L[0]; for (const l of L) if (Math.abs(l - c.want) < Math.abs(h - c.want)) h = l; if (c.rd < 7.2 && !block && Math.abs(h - c.want) > .05 && free(c, h, P) || c.rd <= 0) { c.want = c.go = h; c.rd = 0; } if (block === P) c.rd = Math.max(c.rd, 1); if (c.J || c.gate) c.rd = 0; }
      // indicators for lanes and corners
      else if (c.J) bl = c.tb || 0; else if (Array.isArray(c.nx) && left < 34) { const n = c.nx[0], b = pose(n, c.nx[1], Math.min(6, n.L), 0), t = -c.fz * b.tx + c.fx * b.tz; bl = c.tb = t < -.45 ? -1 : t > .45 ? 1 : 0; out = bl > 0 ? 1 : 0; }
      if (!bl && clearRoad && Math.abs(c.want - c.d) > .9) { bl = c.want > c.d ? 1 : -1; out = bl > 0 ? 1 : 0; }
      // people meeting the taxi
      if (block === P && c.cr <= 0) { const h = Math.abs(Math.sin(P.a) * c.fx + Math.cos(P.a) * c.fz); if (h < .6 && bg < 11 && c.v < 5 && !c.two) { if (!c.met) { c.met = 1; if (c.mood < .5) { c.wv = 3.2; c.fl = .8; S.log.wave++; } else { c.mad = 2.4; cb.honk(c); } } if (c.wv > 0) tv = 0; } } else if (c.met && c.pd > 14) c.met = 0;
      if (c.pushy && block && clearRoad && c.v > 4.5 && bg < 13 && c.fl <= -3 && (block === P ? pv : block.v) < c.v + 1 && R() < dt * .35) { c.fl = .8; S.log.flash++; if (R() < .35) cb.honk(c); }
    }
    if (!bl && c.fg && c.v > 1) bl = c.fg; if (c.fl <= 0) c.fl -= dt; c.bl = bl; c.arm = (out && (c.sg === 'arm' || c.k === 'bus') || c.wv > 0) ? Math.min(1, c.arm + dt * 4) : Math.max(0, c.arm - dt * 4);
    // a lane change is announced first, by most
    if (c.want !== c.go) { if (c.hold <= 0) c.hold = c.two || c.J ? .01 : c.pushy ? .3 : .75; c.hold -= dt; if (c.hold <= 0) { c.go = c.want; c.hold = 0; } } else c.hold = 0;
    return tv; };
  // nobody coming the other way for a good while
  const open = (c, w, P) => { const rx = -c.fz, rz = c.fx, L = lanes(c.e); if (w <= L.at(-1) + .4) return true; for (const o of near) { if (o === c) continue; const dx = o.X - c.X, dz = o.Z - c.Z, f = dx * c.fx + dz * c.fz, s = dx * rx + dz * rz + c.d; if (o.fx * c.fx + o.fz * c.fz < -.5 && f > -3 && f < 24 + o.v * 5.5 && Math.abs(s - w) < (o.w + c.w) / 2 + .5) return false; if (o !== c && o.rd > 0 && o.e === c.e && Math.abs(f) < 30) return false; } if (P.on) { const dx = P.x - c.X, dz = P.z - c.Z, f = dx * c.fx + dz * c.fz, s = dx * rx + dz * rz + c.d; if (Math.sin(P.a) * c.fx + Math.cos(P.a) * c.fz < -.5 && f > -3 && f < 24 + Math.abs(P.v) * 5.5 && Math.abs(s - w) < 1.75 + c.w / 2) return false; } return true; };

  const side = c => c.job?.off != null ? c.job.off : c.aside > 0 ? -c.e.w / 2 + c.w / 2 + .1 : c.go;
  const dip = (c, acc, dt) => { const t = clamp(-acc * .0042, -.012, .026) * (c.big ? .55 : 1); c.dpv += ((t - c.dp) * 70 - c.dpv * 8) * dt; c.dp += c.dpv * dt; return c.dp; };
  // what the lamps are doing, packed for the shader: 1 hazard, 2 spilled, 4 left, 8 right, 16 headlight flash
  const lamps = (c, time) => { const b = Math.sin(time * 8.5 + c.id * 1.7) > 0, l = c.bl || 0, own = c.sg === 'lamp' || c.fg || l === 2 || c.halt, hz = c.cr > 0 || l === 2; return (c.cr > 0 && b ? 1 : 0) + (c.sp ? 2 : 0) + (b && (hz || own && l < 0) ? 4 : 0) + (b && (hz || own && l === 1) ? 8 : 0) + (c.fl > 0 && Math.sin(c.fl * 15) > 0 ? 16 : 0); };

  let me = null; const by = h => me && Math.hypot(h.x - me.x, h.z - me.z) < 9; // whoever stands beside the player has made up their mind
  const tick = (dt, time, P, cb) => { me = P;
    if (S.on) scout(dt, P, cb); for (let i = later.length; i--;) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
    for (let i = walk.length; i--;) { const w = walk[i], p = w.p; w.t += dt; const k = Math.min(1, w.t / w.T); p.x = w.x0 + (w.x - w.x0) * k; p.z = w.z0 + (w.z - w.z0) * k; if (k >= 1) { walk.splice(i, 1); p.v = 0; p.A = 0; p.pose = w.pose; w.then?.(p); } }
    for (let i = guests.length; i--;) if (Math.hypot(guests[i].x - P.x, guests[i].z - P.z) > 120) { const p = guests.splice(i, 1)[0]; for (let k = walk.length; k--;) if (walk[k].p === p) walk.splice(k, 1); crowd.gone(p); }
    for (let i = away.length; i--;) { const p = away[i]; if (Math.hypot(p.bx - P.x, p.bz - P.z) > 150) { away.splice(i, 1); p.x = p.bx; p.z = p.bz; p.a = p.ba; p.off = p.busy = 0; } } };

  // ---- the people at the wheel, and the men behind the tempo
  const cast = (time, P) => { let n = 0, bN = 0;
    for (const c of near) { if (!c.on || !c.M || c.cut || c.two || c.k === 'cart') continue; const q = SEAT[c.k], arm = c.arm > .05, hot = c.mad > 0;
      if (q && n < 12 && (c.pd < 24 || (arm || hot || c.wv > 0) && c.pd < 46) && c.pd > c.len / 2 - 1) { n++; const a = c.a + c.oa, s = Math.sin(a), k = Math.cos(a), id = c.uid + 'd', look = c.pd < 16 && (hot || c.wv > 0 || c.met || P.horn || c.pd < 7) ? clamp(wrap(Math.atan2(P.x - c.X, P.z - c.Z) - a), -1.2, 1.2) : c.bl === 1 ? -.5 : c.bl === -1 ? .4 : 0; const p = crowd.rider(id, c.X + k * q[0] + s * q[2], c.y + q[1], c.Z - s * q[0] + k * q[2], a, 0, time, 0, CAB[c.k] || BUS[c.k] || c.k === 'tempo' ? 'shirt' : WHO[c.id % WHO.length], hot ? 15 : c.wv > 0 ? 14 : arm ? 12 : 8, 0, 0, CAB[c.k] || BUS[c.k] ? KHAKI : null, 1); if (p) p.lk += (look - p.lk) * .14; }
      const j = c.job; if (c.k === 'tempo' && j?.k === 'load' && j.st === 1 && c.pd < 95) for (let m = 0; m < 2; m++) { const f = (time / 7.5 + m * .5 + c.id * .13) % 1, k = f < .42 ? f / .42 : f < .5 ? 1 : f < .92 ? 1 - (f - .5) / .42 : 0, go = f < .42 || f > .5 && f < .92, lat = .5 + k * (c.d + c.e.w / 2 + 1.5), back = -c.len / 2 - .55 + k * .5 + m * .1, a = c.a, X = c.X + Math.cos(a) * lat + Math.sin(a) * back, Z = c.Z - Math.sin(a) * lat + Math.cos(a) * back, y = c.y + (lat > c.d + c.e.w / 2 - .1 ? .165 : 0), full = f < .46 || f > .96, h = Math.atan2(Math.cos(a), -Math.sin(a)) + (f < .46 ? 0 : f < .94 ? Math.PI : Math.PI / 2); crowd.rider(c.uid + 'm' + m, X, y, Z, h, 0, time, 0, m ? 'kurta' : 'shirt', full ? 6 : 0, 0, go ? k * 9 + .01 : 0); if (full && bN < 12) { dm.position.set(X, y + 1.68, Z); dm.rotation.set(0, h, 0); dm.updateMatrix(); bale.setMatrixAt(bN++, dm.matrix); } } }
    bale.count = bN; bale.visible = bN > 0; bale.instanceMatrix.needsUpdate = true; };
  const riderPose = c => c.job?.k === 'phone' && c.job.st === 1 ? 13 : c.mad > 0 ? 9 : c.arm > .05 && c.sg === 'arm' ? 12 : 8;
  // honked at while standing: a wave that means "one minute", and a little more hurry
  const hurry = c => { if (!c.halt || !c.job) return false; if (c.job.st === 1 && c.job.k !== 'stop') { if (c.job.t > 3.5) c.job.t = Math.max(3.5, c.job.t * .5); } c.wv = 1.8; return true; };
  const rest = () => { later.length = 0; for (const w of walk.splice(0)) { const p = w.p; p.v = 0; p.A = 0; p.pose = w.pose; if (guests.includes(p)) continue; if (p.bx != null) { p.x = p.bx; p.z = p.bz; p.a = p.ba; p.busy = 0; } if (w.gone) crowd.gone(p); } for (const p of guests.splice(0)) crowd.gone(p); };
  return { S, stops, walk, guests, away, fresh, think, side, dip, lamps, tick, cast, riderPose, hurry, rest, start, room };
}
