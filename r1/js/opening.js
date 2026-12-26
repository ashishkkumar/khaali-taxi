// The opening drive: dusk on Marine Drive, a bride late for CSMT, a local to keep up with, the station lighting up, and the title.
// Everything is tied to where the taxi is, not to a clock, so it can be driven well, badly or very slowly and still arrive.
import * as THREE from 'three';
import { HOLD } from './scenery.js';
import { PLACES } from './places.js';
import { U, MONSOON } from './patch.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Marine Drive, Veer Nariman Road, Maharshi Karve Road beside the tracks, Metro, and Corporation Street down to CSMT
const VIA = [[-707, 980], [-517, 533], [-60, 607], [-148, -54], [-257, -421], [89, -539], [657, -150]], START = [-672, 916], HAIL = [-560, 672];
const WHO = ['Meher, the bride', 'bride', ['My mother has called eleven times.', 'Do I still look like a bride? Don’t turn round. Just say yes.', 'If I miss it, you’re marrying him.']];
const LOUD = [['Thoda jaldi, please?'], ['Boss. The wedding is TODAY.', 'That handcart just overtook us.'], ['BHAIYA! JALDI!', 'MY MOTHER IS CALLING. AGAIN.']];

export function makeOpening({ net, D, P, ex, crowd, traffic, street, snd, say, toast, place, touch, taught = () => false }) {
  const E = net.E, N = D.nodes, csmt = PLACES.find(p => p.id === 'csmt');
  // ---- the way to CSMT from anywhere. The planned roads are cheap, so any wrong turn leads back to them
  const onWay = new Set(), nodeAt = ([x, z]) => { let b = 0, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n[0] / 10 - x, n[1] / 10 - z); if (d < bd && net.inc[i].some(([k]) => E[k].c <= 2 && !E[k].deck)) { bd = d; b = i; } }); return b; };
  const field = goal => { const cost = new Float64Array(N.length).fill(1e9), next = new Array(N.length).fill(null), Q = new Set([goal]); cost[goal] = 0; while (Q.size) { let u = -1; for (const q of Q) if (u < 0 || cost[q] < cost[u]) u = q; Q.delete(u); for (const [k, end] of net.inc[u]) { const e = E[k]; if (e.x) continue; const v = end ? e.a : e.b, against = e.o && !end, c = cost[u] + e.L * (onWay.has(k) && !against ? .25 : 1 + e.c * .4) * (against ? 8 : 1) + 2; if (c < cost[v]) { cost[v] = c; next[v] = [k, end ? 1 : -1, u]; Q.add(v); } } } return { cost, next }; }; // next: road, direction, far node
  { const pts = VIA.map(nodeAt); for (let i = pts.length - 1; i > 0; i--) { const f = field(pts[i]); let n = pts[i - 1]; for (let g = 0; g < 60 && f.next[n]; g++) { onWay.add(f.next[n][0]); n = f.next[n][2]; } } }
  const goal = nodeAt(VIA.at(-1)), F = field(goal);
  const way = () => { // the road ahead as points 4 m apart, with the road each belongs to
    const r = P.road; if (!r || r.e.x) return null; let e = r.e, q = net.at(e, r.s), dir = e.o ? 1 : q.tx * Math.sin(P.a) + q.tz * Math.cos(P.a) >= 0 ? 1 : -1, s = r.s, n = dir > 0 ? e.b : e.a; const out = []; if (!e.o && F.cost[dir > 0 ? e.a : e.b] + 60 < F.cost[n]) { dir = -dir; n = dir > 0 ? e.b : e.a; } if (n !== goal && F.cost[n] >= 1e9) return null;
    for (let g = 0; g < 90; g++) { const L = dir > 0 ? e.L - s : s; for (let u = 0; u < L; u += 4) { const p = net.at(e, s + dir * u); out.push({ x: p.x, z: p.z, tx: p.tx * dir, tz: p.tz * dir, e, dir, s: s + dir * u }); } if (n === goal || !F.next[n]) break; const [k, d, m] = F.next[n]; e = E[k]; dir = d; s = d > 0 ? 0 : e.L; n = m; } return out.length > 1 ? out : null; };
  const turnIn = w => { // the next real corner: distance, side, street
    if (w[0].tx * Math.sin(P.a) + w[0].tz * Math.cos(P.a) < -.4) return { d: 0, back: 1 }; for (let i = 0; i < Math.min(w.length - 9, 55); i++) { const a = w[i], b = w[i + 8], c = a.tx * b.tx + a.tz * b.tz; if (c < .76) { const side = a.tx * b.tz - a.tz * b.tx > 0 ? 1 : -1; let k = i + 1; while (k < i + 8 && w[k].tx * a.tx + w[k].tz * a.tz > .9) k++; const o = w[Math.min(w.length - 1, k + 8)]; return { d: k * 4, side, key: Math.round(w[k].x / 40) + ',' + Math.round(w[k].z / 40), name: o.e.name }; } } return null; };

  // ---- the local out of Churchgate
  const tk = street.trains[0], TP = []; for (let s = 0; s < tk.L; s += 5) TP.push(tk.at(s)); const along = () => { let b = 0, bd = 1e9; TP.forEach((p, i) => { const d = Math.hypot(p[0] - P.x, p[1] - P.z); if (d < bd) { bd = d; b = i; } }); return [b * 5, bd]; }, LEN = 243;
  const train = { st: 0, pos: 0, v: 0, clack: 0, lead: 0 };
  const local = dt => {
    const T = train; if (T.st === 0 || T.st === 9) return; const [s, off] = along(), karve = off < 75; T.lead = T.pos + LEN - s; T.off = off;
    if (T.st === 1) { if (karve && s > 60 && P.v > 1 && ex.ride) { T.st = 2; T.t = 0; snd.trainHorn(.2); speak('The Virar local! My brother says nobody beats it.', 4.5); } return; }
    T.t += dt; let want; if (T.st === 2) { const mark = P.v > 15 ? -14 : P.v > 11 ? 46 : 72; T.look = clamp((T.lead + 30) / 60, 0, 1) * clamp(1.6 - T.lead / 120, 0, 1); want = karve ? clamp(P.v + (mark - T.lead) * .11, 7.5, P.v > 15 ? 14.2 : 18.5) : 15; if (T.t > 6 && !T.cheer) { T.cheer = 1; toast('Stay with the local'); } T.ahead = T.lead < 2 ? (T.ahead || 0) + dt : 0; if (T.ahead > 1 && !T.won) { T.won = 1; if (ex.ride) ex.ride.bonus = 20; snd.trainHorn(.12); speak('We’re in front! We beat the local! I’m telling everyone.', 4.5); } if (T.t > 26 && !T.won && T.cheer === 1 && T.lead < 90) { T.cheer = 2; speak('Side by side! Wave at them. No, DRIVE. I’ll wave.', 4); }
      if (T.t > 8 && (s > 760 || !karve)) { T.st = 3; snd.trainHorn(.16); if (karve && !T.won) speak('Fine. It didn’t have to stop for a bride.', 4.5); } } else want = 25;
    T.v += clamp(want - T.v, -1.6 * dt, (T.v < 6 ? 1.5 : 1.9) * dt); T.pos += T.v * dt; if (T.pos >= tk.L - 262) { T.pos = tk.L - 262; T.v = 0; if (T.st === 3) T.st = 4; }
    const near = clamp(1 - (off - 15) / 130, 0, 1) * clamp(1 - (Math.abs(T.pos + LEN / 2 - s) - LEN / 2) / 160, 0, 1); snd.train(near * Math.min(1, T.v / 10)); if (near > .05 && (T.clack += T.v * dt) > 10.2) { T.clack = 0; snd.noise(.09 * near, 700, .05, 'bandpass'); setTimeout(() => snd.noise(.07 * near, 600, .05, 'bandpass'), 110); }
  };
  const handBack = () => { // give the train back to its timetable when nobody can see the swap
    if (street.train === train && !op.on) { const p = tk.p, d = Math.min(...[0, .25, .5, .75, 1].map(k => { const q = tk.at(tk.L * k); return Math.hypot(q[0] - P.x, q[1] - P.z); }), along()[1]); if (d > 330 || street.trainDue(0) === street.train.pos) street.train = null; } };

  // ---- small helpers
  let waiting = false, handAt = 14, best = 1e9, bestW = null, lost = 0, fails = 0, mend = 0, held = 0, hx = 0, hz = 0, t = 0, st = '', since = 0, loud = 0, saidT = -9, told = new Set(), w = null, wT = 0, sweep = 0, wet = 0, tod = .4, flash = 0, h = null, pal = null, seenA = 0, total = 1, chatN = 0, turned = '', stuck = 0, jam = 0, flood = 1, cineT = 0, lampN = 0, prog = 0, free = 0;
  const speak = (text, s = 4) => { saidT = t; say(WHO[0], text, s, loud); }, once = (k, f) => { if (!told.has(k)) { told.add(k); f(); } };
  const job = (a, b, c) => { $('job').hidden = false; $('jobw').textContent = a; $('jobq').textContent = b; $('jobd').textContent = c; };
  const spot = (e, s) => { const q = net.at(e, s, -(e.w / 2 + .8)), n = net.near(q.x, q.z, 0); return n && n.margin > .35 && !net.push(q.x, q.z, .35, 0) ? { ...q, a: Math.atan2(-q.tz * -1, q.tx * -1) } : null; };
  const wait = q => { if (h) { crowd.gone(h.p); street.pin(null); } const a = Math.atan2(-q.tz, q.tx); h = { x: q.x, z: q.z, who: WHO, p: crowd.still(q.x, q.z, a, 3, 'bride', .165, { watch: 1, brolly: false }) }; street.pin(q.x, q.z); };
  const lamps = D.lamps.map(l => [l[0] / 10, l[1] / 10]).filter(l => l[0] < -430 && l[1] > -1050 && l[1] < 940).map(l => l[1]).sort((a, b) => b - a);

  // nobody at the wheel: a gentle cruise, keeping its distance, then in to the kerb well short of the bride, and there it waits
  const cruise = d => { const r = P.road; if (!r) return { st: 0, th: 0, br: 1 }; const fx = Math.sin(P.a), fz = Math.cos(P.a), near = clamp((130 - d) / 50, 0, 1), n = way(), k = n && n[Math.min(3, n.length - 1)] || { e: r.e, s: r.s + 9 }, lane = net.lanes(k.e)[0], q = net.at(k.e, k.s, lane + (-(k.e.w / 2 - 1.15) - lane) * near), a = Math.atan2(q.x - P.x, q.z - P.z); let v = clamp((d - 58) * .16, 0, 6.5);
    for (const c of traffic.fleet) if (c.on && c.pd < 26) { const dx = c.X - P.x, dz = c.Z - P.z, f = dx * fx + dz * fz; if (f > 0 && Math.abs(dx * fz - dz * fx) < 1.1 + c.w / 2) v = Math.min(v, Math.max(0, (f - c.len / 2 - 5) * .5)); }
    return { st: P.v > .4 ? clamp(-wrap(a - P.a) * 2.2, -1, 1) : 0, th: P.v < v - .4 ? .5 : 0, br: v < .3 ? .8 : P.v > v + .8 ? .35 : 0 }; };

  const op = {
    on: false, shot: false, get stage() { return st; }, get waiting() { return waiting; }, get tod() { return tod; }, get wet() { return wet; }, get flash() { return flash; }, get rolling() { return st === 'roll'; }, get way() { return w; }, get hail() { return h; }, train, get glance() { return op.on && train.st === 2 && P.v > 2 ? train.look || 0 : 0; }, get loud() { return loud; },
    // wait: nobody has touched anything yet, so the taxi cruises by itself and nobody speaks
    start(quiet) {
      waiting = !!quiet; handAt = 14; op.on = true; op.shot = false; held = lost = fails = mend = 0; best = 1e9; bestW = null; t = since = loud = wet = flash = chatN = stuck = jam = cineT = lampN = prog = free = 0; saidT = -9; told = new Set(); turned = ''; tod = .43; seenA = 0; ex.quiet(true); Object.assign(train, { st: 1, pos: 0, v: 0, t: 0, clack: 0, cheer: 0, won: 0, ahead: 0 }); street.train = train; flood = U.flood.value = 0; // the station is dark until you turn up
      const n = net.near(START[0], START[1], 0, null, 6), e = n.e, d = net.lanes(e)[0], q = net.at(e, n.s, d), a = Math.atan2(q.tx, q.tz); place(q.x, q.z, a); P.vx = q.tx * 8; P.vz = q.tz * 8; P.v = 8; P.gear = 2; sweep = P.z - 30; Object.assign(street.sweep, { k: 1, z: sweep }); while (lampN < lamps.length && lamps[lampN] > sweep) lampN++;
      const m = net.near(HAIL[0], HAIL[1], 0, null, 6); let s = null; for (let k = 0; k < 14 && !s; k++) s = spot(m.e, m.s + (k % 2 ? -1 : 1) * k * 1.3); wait(s || net.at(m.e, m.s, -(m.e.w / 2 + .8)));
      pal = crowd.still(h.x - 1.1, h.z + 1.5, h.p.a, 5, 'kameez', .165, { watch: 1, brolly: false }); st = 'roll'; snd.radio(true); $('job').hidden = true; w = null; wT = 0;
    },
    wake() { if (!waiting) return; waiting = false; t = 0; saidT = -9; handAt = 5; snd.radio(true); },
    clear() { for (const c of traffic.fleet) if (c.on) { const dx = c.X - P.x, dz = c.Z - P.z, f = dx * Math.sin(P.a) + dz * Math.cos(P.a); if (Math.hypot(dx, dz) < 16 || f > 0 && f < 75 && Math.abs(dx * Math.cos(P.a) - dz * Math.sin(P.a)) < 5) traffic.hide(c); } },
    // the taxi drives itself for the first few seconds, until you touch anything
    hands(input) { if (st !== 'roll') return null; const d = Math.hypot(h.x - P.x, h.z - P.z); if (waiting) return cruise(d); if (input || t > handAt || d < 100) { st = 'hail'; toast(taught() ? 'She’s yours' : touch ? 'She’s yours. Drive.' : 'She’s yours. Arrows or WASD to drive.'); return null; } const r = P.road; if (!r) return null; const q = net.at(r.e, r.s + 13, net.lanes(r.e)[0]), a = Math.atan2(q.x - P.x, q.z - P.z); return { st: clamp(-wrap(a - P.a) * 2.4, -1, 1), th: P.v < 9 ? .7 : 0, br: 0 }; },
    ask() { const c = w && turnIn(w); speak(c ? c.back ? 'Behind us! CSMT is behind us!' : `${c.side > 0 ? 'Right' : 'Left'}, onto ${c.name || 'the next road'}!` : 'Straight! CSMT! The big one with the dome!', 4); },
    update(dt, act) {
      if (!waiting) t += dt; if (flash > 0) flash = Math.max(0, flash - dt * 3.2); if ((wT -= dt) < 0) { wT = .3; const n = way(); if (n) w = n; ex.route = n && st !== 'roll' && st !== 'hail' ? n : null; HOLD.clear(); if (n && jam < 4) { let k = 0, was = null; for (let i = 0; i < Math.min(n.length, 45) && k < 3; i++) { const q = n[i], g = q.e.g[q.dir > 0 ? 1 : 0]; if (q.e !== was) { was = q.e; if (g >= 0 && !HOLD.has(g >> 1)) { HOLD.set(g >> 1, g & 1); k++; } } } } }
      const left = w ? w.length * 4 : 3000; const ride = ex.ride;
      // lamps come on just ahead of the bonnet; once she is in, the light runs away round the whole bay
      sweep = Math.min(sweep, P.z - 42); if (ride) sweep -= dt * clamp((t - since) * 60, 0, 210); street.sweep.z = sweep; while (lampN < lamps.length && lamps[lampN] > sweep) { if (!ride) snd.click(.05); lampN++; }
      snd.radioTick(ride ? .7 : 1);
      if (st === 'roll' || st === 'hail') {
        if (!waiting) once('dj', () => { say('Radio Chowpatty', 'Six fifty-two. The lamps are coming on along the Necklace, and at CSMT somebody is still looking for the switch.', 7); saidT = t; });
        const dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz), past = dx * Math.sin(P.a) + dz * Math.cos(P.a) < 0;
        if (waiting) ; else if (d < 170 && !act.busy) { if (t > 6.5) once('see', () => speak('TAXI! Taxi! Stop, stop, stop!', 4)); job('A bride, waving', 'With more gold than luggage.', d < 8 ? 'Stop here' : `Stop beside her, ${Math.max(5, Math.round(d / 5) * 5)} m`); } else if (d >= 170) $('job').hidden = true;
        if (d < 7 && Math.abs(P.v) < 1.2 && !act.busy) { street.pin(null); const g = h; h = null; st = 'board'; $('job').hidden = true; act.in(g, () => { since = t; ex.charter(WHO, csmt, op); st = 'ride'; total = w ? w.length * 4 : 2700; speak('CSMT! My whole wedding is on the 7:40 to Nashik. Except me.', 5.5); }); }
        else if (d > (past ? 38 : 260) && t > 6 && !act.busy) { // drove past her: she gets ahead of you somehow
          let q = null; if (w) for (let i = 24; i < Math.min(w.length, 60) && !q; i++) if (w[i].dir > 0 || !w[i].e.o) { const k = w[i], c = k.dir > 0 ? spot(k.e, k.s) : null; if (c && k.e.c <= 2 && k.s > 8 && k.s < k.e.L - 8) q = c; } if (q) { wait(q); toast('She’s running. She’ll catch you further on.'); told.delete('see'); } }
        // a minute and a half without managing to stop for her: the taxi finds itself at her side
        if (st === 'hail' && t > 90 && h && !act.busy && !(mend > 0)) { mend = .45; $('fade').classList.add('on'); }
        if (mend > 0 && (mend -= dt) <= 0) { $('fade').classList.remove('on'); if (h) { const m = net.near(h.x, h.z, 0, null, 12), q = m && net.at(m.e, m.s, net.lanes(m.e)[0]); if (q) { place(q.x, q.z, Math.atan2(q.tx, q.tz)); op.clear(); } } }
        if (st === 'hail' && Math.abs(P.v) < .5) { stuck += dt; if (stuck > 14) { stuck = 0; toast(touch ? 'Hold Go to drive on to the bride' : 'Up arrow or W to drive on to the bride'); } } else stuck = 0;
      }
      if (!ride) { if (st !== 'board') prog = 0; return op.sky(dt, left); }
      if (st !== 'ride') return op.sky(dt, left);
      prog = Math.max(prog, total - left); const rt = t - since, c = w && turnIn(w), wasLoud = loud, lag = rt - 14 - prog / 8; loud = lag > 70 ? 3 : lag > 40 ? 2 : lag > 18 ? 1 : 0;
      ride.cue = c ? c.back ? 'Turn round when you can' : c.d < 190 ? `${c.side > 0 ? 'Right' : 'Left'} ${c.d < 14 ? 'here' : 'in ' + Math.max(10, Math.round(c.d / 10) * 10) + ' m'}${c.name ? ', ' + c.name : ''}` : 'Straight on' : P.road?.e.deck ? 'Down off the flyover' : 'Straight on';
      if (c && !c.back && c.d < 105 && turned !== c.key && Math.abs(P.v) > 1) { turned = c.key; if (t - saidT > 1.6) speak(c.side > 0 ? ['Right! Right here!', 'Right, right, right!', 'This right. THIS one.'][chatN % 3] : ['Left! Left here!', 'Left, left, left!', 'This left. THIS one.'][chatN % 3], 2.6); }
      const quiet = t - saidT > 5.5; if (quiet) { if (rt > 5) once('necklace', () => P.z > 520 && speak('Look. They put the lights on for me.', 4)); else; }
      if (MONSOON && (left < 1190 || rt > 230)) once('rain', () => { op.pour = 1; flash = calm ? 0 : 1; setTimeout(() => op.on && snd.thunder(), 500); setTimeout(() => op.on && speak('No. No, no, no. Not TODAY.', 4), 1700); saidT = t; });
      if (t - saidT > 5.5) { if (left < 1190 && left > 980) once('sky', () => speak('Look at that sky. Same blue as my mother’s second-best sari.', 4)); else if (left < 950 && left > 740) once('hair', () => speak('Window up, please! Four hours, this hair took.', 3.5)); else if (left < 720 && left > 460) once('metro', () => speak('He proposed at Metro. In the interval. With popcorn.', 4)); }
      // the station is dark, and then it isn't: the arches light first, and the dome is kept for the last shot
      if (left < 430 && left > 250 && t - saidT > 2) once('dark', () => speak('Why is it dark? Have they all gone home?', 3.5)); if (left < 75 || Math.hypot(P.x - csmt.x, P.z - csmt.z) < 85) { once('sight', () => { snd.thud(.3); setTimeout(() => op.on && snd.thud(.22), 700); setTimeout(() => op.on && speak('There! Look at it. All dressed up for a wedding.', 4.5), 900); saidT = t; }); flood = Math.min(.36, flood + dt * .1); }
      if (Math.hypot(P.x - csmt.x, P.z - csmt.z) < csmt.r) once('here', () => speak('Here! Here, here, here!', 4));
      if (t - saidT > 11 && !act.busy) { if (loud) speak(LOUD[loud - 1][chatN++ % LOUD[loud - 1].length], 3.5); else if (rt > 45 && chatN < 3 && train.st !== 2) speak(WHO[2][chatN++ % 3], 4.5); else if (wasLoud !== loud) saidT = t; }
      // no nearer for a minute and a half, however hard they are driving: she knows a short cut, and a longer one each time
      if (left < best - 40) { best = left; bestW = w; lost = 0; } else if (Math.abs(P.v) > .5 && left > 60 && !act.busy) lost += dt;
      if (lost > 90 && bestW && !(mend > 0)) { mend = .45; $('fade').classList.add('on'); }
      if (mend > 0 && (mend -= dt) <= 0) { const q = bestW[Math.max(0, Math.min(6 + fails * 45, bestW.length - 22))], L = net.lanes(q.e)[0], p = net.at(q.e, q.s, q.e.o ? L : L * q.dir); fails++; lost = held = jam = stuck = 0; best = 1e9; bestW = null; wT = 0; place(p.x, p.z, Math.atan2(p.tx * q.dir, p.tz * q.dir)); op.clear(); $('fade').classList.remove('on'); speak(fails > 1 ? 'Another short cut. Don’t ask.' : 'I know a short cut. Shut your eyes.', 4); saidT = t; }
      // held up: let the signals run as normal, and in the end somebody gives way
      { const fx = Math.sin(P.a), fz = Math.cos(P.a), ahead = traffic.fleet.filter(o => { if (!o.on || o.pd > 16) return false; const dx = o.X - P.x, dz = o.Z - P.z; return dx * fx + dz * fz > 0 && Math.abs(dx * fz - dz * fx) < 2.6; }); if (Math.abs(P.v) < 1 && !act.busy && ahead.length) jam += dt; else if (Math.abs(P.v) > 3) jam = Math.max(0, jam - dt * 3); if (jam > 16) { jam = 5; const o = ahead.find(o => o.v < .6); if (o) { traffic.hide(o); if (t - saidT > 3) speak('He’s moved. Go, go, go!', 3); } } // still in the same spot after a good while: clear everyone who is stopped around the bonnet, and keep doing so
        if (Math.hypot(P.x - hx, P.z - hz) > 10 || act.busy) { hx = P.x; hz = P.z; held = 0; } else if ((held += dt) > 28) { held = 22; let n = 0; for (const o of traffic.fleet) if (o.on && o.v < 1.5 && o.pd < 20) { const dx = o.X - P.x, dz = o.Z - P.z; if (dx * fx + dz * fz > -1 && Math.abs(dx * fz - dz * fx) < 6) { traffic.hide(o); n++; } } if (n && t - saidT > 3) speak('He’s moved. Go, go, go!', 3); } }
      if (Math.abs(P.v) < .5 && !act.busy && left > 60) { stuck += dt; if (stuck > 9) { stuck = -8; if (net.push(P.x + Math.sin(P.a) * 1.6, P.z + Math.cos(P.a) * 1.6, .8, P.layer) || P.road?.margin > .5) toast(touch ? 'Stuck? Pause, then Back to the road' : 'Stuck? Press R for the road'); for (const o of traffic.fleet) if (o.on && o.pd < 22 && o.v < .6) o.ghost = 4; } } else stuck = Math.max(0, stuck - dt);
      local(dt); op.sky(dt, left);
    },
    sky(dt, left) { // the light follows the road, never faster than an evening should
      const k = st === 'ride' || st === 'title' ? clamp(1 - left / total, 0, 1) : 0, want = st === 'title' ? .82 : k < .3 ? .54 + k / .3 * .06 : k < .55 ? .6 + (k - .3) / .25 * .1 : Math.min(.8, .7 + (k - .55) / .3 * .1); tod += clamp(want - tod, 0, dt * .005 + (want - tod > .25 ? dt * .03 : 0)); if (op.pour) wet = Math.min(1, wet + dt * .17); U.flood.value = flood * flood * (3 - 2 * flood); },
    arrived() { st = 'title'; for (const c of traffic.fleet) if (c.on) { const dx = c.X - 627, dz = c.Z + 172, f = dx * .965 + dz * .263, l = Math.abs(dx * .263 - dz * .965); if (f > -60 && f < 30 && l < 14 || c.big && f < 60 && l < 24) traffic.hide(c); } cineT = 0; HOLD.clear(); ex.route = null; op.shot = true; P.hold = 1; street.sweep.z = -1e9; snd.radio(true, 1.5); },
    // the last shot: past the taxi and up to the dome. Returns true when it is over
    title(dt, skip) { cineT += dt; if (cineT > .9) { once('dome', () => snd.thud(.35)); flood = Math.min(1, flood + dt * .2); } op.sky(dt * 6, 0); if (snd.on) snd.radioTick(1); if (cineT > 1.8) $('hud').hidden = true; if (cineT > 3.6 && $('title').hidden && !op.said) { op.said = 1; $('hud').hidden = true; $('title').hidden = false; } return cineT > 11 || skip && cineT > 3; },
    camera(cam) { const k = calm ? .5 : clamp(cineT / 11, 0, 1), e = k * k * (3 - 2 * k); cam.position.set(626.5 + e * 3, 1.9 + e * 2.6, -172.5 + e * 1.4); cam.fov = 58 - e * 4; cam.updateProjectionMatrix(); cam.lookAt(703 + e * 6, 14 + e * 8, -151); },
    end() { // however it ended: put everything back
      const was = st; waiting = false; if (mend > 0) { mend = 0; $('fade').classList.remove('on'); } op.on = op.shot = false; op.pour = 0; op.said = 0; st = ''; HOLD.clear(); street.pin(null); if (h) { crowd.gone(h.p); h = null; } if (pal) { crowd.gone(pal); pal = null; } if (ex.ride?.script) ex.charter(null); ex.route = null; ex.quiet(false); street.sweep.z = -1e9; U.flood.value = 1; snd.radio(false); snd.train(0); $('title').hidden = true; $('job').hidden = true; if (train.st === 1) { train.st = 0; street.train = null; } else if (train.st === 2) train.st = 3; free = 1; return was; },
    after(dt) { if (street.sweep.k > 0 && U.night.value > .97) street.sweep.k = 0; else if (street.sweep.k > 0) street.sweep.k = Math.max(0, street.sweep.k - dt * .06); if (street.train === train) { if (train.st === 3) local(dt); handBack(); } }
  };
  return op;
}
