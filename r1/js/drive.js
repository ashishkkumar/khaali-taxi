// How the taxi feels: a heavy old Padmini on soft springs, with a four-speed gearbox and drum brakes.
// Game.js handles walls and traffic; this file decides how the car answers your hands and feet.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
export const FEEL = { weight: .65, grip: .5, steer: .5, cam: .6 };
const TOP = [5.2, 6.8, 12.8, 19.5, 28.5], PULL = [4.6, 5.4, 4.1, 2.9, 1.9], WB = 2.36; // reverse, then 1 to 4: m/s and m/s²
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, noise = x => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return (h1(i) + (h1(i + 1) - h1(i)) * k) * 2 - 1; };

export function makeCar({ P, F, surf, snd, hero }) {
  Object.assign(P, { gear: 1, sh: 0, rpm: .16, bp: 0, yr: 0, th_: 0, lockT: 0, tb: 0, te: 0, skid: 0, revT: 0, pit: 0, pitV: 0, rol: 0, rolV: 0, hea: 0, heaV: 0, lat: 0, load: 0, side: 0, odo: 0, sf: 'tar', wh: [0, 0, 0, 0], hold: 0, es: 0 });
  let pv = 0, was = false, sq = 0, hole = 0;
  const shift = g => { if (g === P.gear) return; const up = g > P.gear; P.gear = g; P.sh = (up ? .3 : .22) * (.75 + F.weight * .5); snd.gear(up); };
  // once a frame: hands, feet and gearbox
  const input = (dt, st, th, br, hb, fast, dmg) => {
    if (P.hold) { th = 0; br = 1; hb = 1; st = 0; }
    const v = P.v, s = Math.abs(v), W = F.weight; st = clamp(st, -1, 1);
    // the wheel takes time to wind on, and has a little play in the middle
    const back = Math.abs(st) < Math.abs(P.steer) || st * P.steer < 0, rate = lerp(2.2, 5.2, F.steer) * lerp(1.15, .72, clamp(s / 22, 0, 1)) * (back ? 1.7 : 1); P.steer += clamp(st - P.steer, -rate * dt, rate * dt); const play = .1 * (1 - F.steer); P.es = Math.sign(P.steer) * Math.max(0, Math.abs(P.steer) - play) / (1 - play);
    // drum brakes: the pedal bites late, and locks if you stand on it
    P.bp = br > P.bp ? Math.min(br, P.bp + dt * (P.tb ? 4.6 : 3.4)) : Math.max(br || 0, P.bp - dt * 7); P.lockT = P.bp > .97 && s > 5 ? P.lockT + dt : s < 1.5 || !br ? 0 : P.lockT; P.lk = P.lockT > (P.tb ? 1.15 : .55); P.th_ += ((th || 0) - P.th_) * Math.min(1, dt * 6);
    // gears
    if (P.sh > 0) P.sh -= dt; if (br && v < .4 && !P.hold) P.revT += dt; else if (!br || th) P.revT = 0;
    if (P.revT > .22) { if (P.gear !== 0) { P.gear = 0; snd.gear(false); } } else if (P.gear === 0 && (th || v > .5)) { P.gear = 1; if (th) snd.gear(true); }
    if (P.gear > 0 && P.sh <= 0) { const g = P.gear, r = v / TOP[g]; if (th && g < 4 && r > (fast ? .94 : .76)) shift(g + 1); else if (g > 1 && (v < TOP[g - 1] * (th ? .52 : .4) || fast && !was && v < TOP[g - 1] * .78)) shift(g - 1); }
    was = fast; const g = P.gear, want = P.sh > 0 ? (th ? .5 : .25) : Math.max(.16 + P.th_ * .16 * (s < 2 ? 1 : 0), s / TOP[g]); P.rpm += (want - P.rpm) * Math.min(1, dt * (P.sh > 0 ? 5 : 11)); P.dmg = dmg; P.fast = fast; P.lock = hb;
  };
  // several times a frame: the car on the road
  const move = (dt, rain) => {
    const th = P.th_, br = P.bp, hb = P.lock, g = P.gear, fx = Math.sin(P.a), fz = Math.cos(P.a), rx = -fz, rz = fx; let vf = P.vx * fx + P.vz * fz, vl = P.vx * rx + P.vz * rz; const wet = (1 - rain * .28) * (P.sf === 'paver' ? .93 : 1), s = Math.abs(vf);
    if (g === 0) { if (P.revT > .22 && vf > -TOP[0]) vf -= PULL[0] * .8 * dt * (1 - clamp(-vf / TOP[0], 0, 1) ** 3); }
    else if (P.sh <= 0 && th > .02) { const r = clamp(vf / TOP[g], 0, 1.2), tq = (.82 + .5 * r - .62 * r * r * r) * (vf < -.2 ? 2.4 : 1), cap = P.fast ? (P.te ? 30.8 : 28.5) : 17.5; if (vf < cap) vf += PULL[g] * (P.te ? 1.2 : 1) * (P.cargo ? .8 : 1) * tq * th * (P.fast ? 1.14 : 1) * (1 - .14 * P.dmg) * lerp(1.14, .9, F.weight) * dt * clamp((cap - vf) / 1.5, 0, 1); }
    const roll = (.35 + s * s * .0011 + (th > .1 ? 0 : P.sh > 0 ? .3 : [.5, 2.1, 1.5, 1.05, .8][g])) * (P.revT > .22 ? 0 : 1); vf -= Math.sign(vf) * Math.min(Math.abs(vf), roll * dt);
    if (br && vf > .02 && !(P.revT > .22)) vf -= Math.min(vf, (P.lk ? 8.2 : 11.2) * (P.tb ? 1.22 : 1) * (P.cargo ? .88 : 1) * br * br * wet * dt); if (br && vf < -.02 && P.hold) vf = 0; if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 5.2 * dt); if (th > .3 && vf < 0) vf += 7 * dt;
    // steering: a real turning circle when slow, limited by the tyres when fast
    const gl = lerp(5.2, 9.4, F.grip) * wet, geo = vf / WB * Math.tan(P.es * lerp(.56, .66, F.steer)), lim = gl * (hb ? 1.7 : 1) / Math.max(s, .5), turn = clamp(geo * (hb && s > 4 ? 1.5 : 1), -lim, lim) * (P.lk ? .3 : 1); P.yr += (turn - P.yr) * Math.min(1, dt * lerp(13, 5.5, F.weight) * (hb ? .8 : 1)); P.a -= P.yr * dt; P.a += P.w * dt; P.w *= Math.exp(-4 * dt);
    const hold = (hb ? 1.5 : P.lk ? 2.2 : lerp(5.5, 11, F.grip)) * wet; vl *= Math.exp(-hold * dt); P.slip = Math.abs(vl) + (P.lk ? 3 : 0); const ox = fx * vf + rx * vl, oz = fz * vf + rz * vl, k = 1 - Math.exp(-hold * .6 * dt); P.vx = lerp(ox, Math.sin(P.a) * vf, k); P.vz = lerp(oz, Math.cos(P.a) * vf, k); P.x += P.vx * dt; P.z += P.vz * dt;
  };
  // once a frame, after moving: the four wheels follow the road and the body wallows on top
  const ride = (dt, time) => {
    const s = Math.abs(P.v), W = lerp(.45, 1.35, F.weight), sx = Math.sin(P.a), sz = Math.cos(P.a); P.odo += s * dt; const R = surf.kind(P.road, P.layer); P.sf = R.n; const am = R.amp * clamp(s / 3, 0, 1); let hit = 0;
    const H = hero.wheels.map((w, i) => { const px = w.w.position.x, pz = w.w.position.z, x = P.x + sz * px + sx * pz, z = P.z - sx * px + sz * pz, g = P.layer ? { y: 0, hole: 0 } : surf.at(x, z); if (g.hole > .02) hit = Math.max(hit, g.hole); return (P.layer ? P.y : g.y) + noise(P.odo * R.fr + i * 37 + pz) * am; });
    const mean = (H[0] + H[1] + H[2] + H[3]) / 4; if (!P.layer) P.y += (mean - P.y) * Math.min(1, dt * 26); H.forEach((h, i) => { const y = clamp(h - P.y, -.12, .14); P.wh[i] = y; hero.wheels[i].w.position.y += (.315 + y - hero.wheels[i].w.position.y) * Math.min(1, dt * 40); });
    const acc = clamp((P.v - pv) / Math.max(dt, .001), -13, 9); pv = P.v; P.acc += (acc - P.acc) * Math.min(1, dt * 14); P.lat += (P.yr * P.v - P.lat) * Math.min(1, dt * 12);
    const w = lerp(12.5, 8.2, F.weight), z = lerp(.36, .17, F.weight), sp = (x, v, t) => { v += (-w * w * (x - t) - 2 * z * w * v) * dt; return [x + v * dt, v]; };
    [P.pit, P.pitV] = sp(P.pit, P.pitV, clamp(-P.acc * .007 * W + (H[2] + H[3] - H[0] - H[1]) / 2 / WB * .9, -.13, .13)); [P.rol, P.rolV] = sp(P.rol, P.rolV, clamp(-P.lat * .0115 * W + (H[0] - H[1] + H[2] - H[3]) / 2 / 1.28 * .9 - P.load * P.side * .5, -.14, .14)); [P.hea, P.heaV] = sp(P.hea, P.heaV, mean - P.y - P.load); P.hea = clamp(P.hea, -.1, .13);
    // idle shudder, top-end rattle
    const idle = s < .6 ? 1 : 0, rat = clamp((P.rpm - .86) * 5, 0, 1), b = hero.body; b.rotation.set(P.pit - Math.atan(P.sl) + Math.sin(time * 71) * .0011 * rat, 0, P.rol + Math.sin(time * 58) * (.0016 * idle + .0013 * rat)); b.position.y = P.hea + Math.sin(time * 63) * (.0012 * idle + .0022 * rat);
    P.skid = (P.lk && s > 1.5 ? 4 : 0) + (P.slip > 2.2 ? P.slip : 0) + (Math.abs(P.lat) > lerp(5.2, 9.4, F.grip) * .93 ? 1.2 : 0); if (P.skid && !sq) sq = 1; if (!P.skid) sq = 0;
    hole = Math.max(0, hole - dt); if (hit && s > 2 && !hole) { hole = .22; snd.thud(Math.min(.4, .1 + s * .018)); return hit; } return 0;
  };
  const still = () => { Object.assign(P, { gear: 1, sh: 0, bp: 0, yr: 0, pit: 0, pitV: 0, rol: 0, rolV: 0, hea: 0, heaV: 0, lat: 0, acc: 0, lockT: 0, lk: false, revT: 0, th_: 0 }); pv = 0; };
  return { input, move, ride, still, TOP, resume() { pv = P.v; } };
}
