// Six seconds of memory. The taxi, the damage and the traffic go back; found places, the map and earnings do not.
const NUM = ['x', 'z', 'y', 'a', 'vx', 'vz', 'v', 'w', 'steer', 'rpm', 'bp', 'yr', 'th_', 'pit', 'pitV', 'rol', 'rolV', 'hea', 'heaV', 'lat', 'load', 'odo', 'sl', 'acc', 'es'], SET = ['gear', 'sh', 'layer', 'side', 'revT', 'lockT', 'sf'];
const CAR = ['e', 'dir', 'u', 'd', 'want', 'nx', 'aside', 'v', 'ox', 'oz', 'oa', 'vx', 'vz', 'va', 'cr', 'df', 'dr', 'sp', 'wob', 'stuck', 'ghost', 'horn', 'ph', 'hitT', 'gate', 'pace', 'mood', 'steer', 'ot', 'jt', 'job', 'halt', 'jc', 'ls', 'bl', 'hold', 'go', 'arm', 'fl', 'mad', 'wv', 'rd', 'rush', 'aim', 'pt', 'wr'];
export const SPAN = 6, STEP = 1 / 30;
const mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export function makeRewind({ P, traffic, hero, deb }) {
  let buf = [], acc = 0, at = null, ride = null; const hurt = [];
  const clear = () => { buf = []; at = null; hurt.length = 0; };
  const take = (time, r) => ({ t: time, p: NUM.map(k => P[k]), s: SET.map(k => P[k]), r: r && { ...r }, cars: traffic.fleet.filter(c => c.on).map(c => ({ c, X: c.X, Y: c.y, Z: c.Z, a: c.a + c.oa, st: CAR.map(k => k === 'job' && c.job ? { ...c.job } : c[k]), J: c.J && { ...c.J } })) });
  const record = (dt, time, r) => { if (r !== ride) { clear(); ride = r; } acc += dt; if (acc < STEP && buf.length) return; acc = 0; buf.push(take(time, r)); while (buf.length > 2 && time - buf[0].t > SPAN) buf.shift(); while (hurt.length && hurt[0].t < buf[0].t) hurt.shift(); };
  const find = t => { let i = buf.length - 1; while (i > 0 && buf[i].t > t) i--; return i; };
  // put the world on screen as it stood at one moment
  const paint = () => { const i = find(at), A = buf[i], B = buf[Math.min(i + 1, buf.length - 1)], k = B === A ? 0 : (at - A.t) / (B.t - A.t); NUM.forEach((n, j) => P[n] = n === 'a' ? turn(A.p[j], B.p[j], k) : mix(A.p[j], B.p[j], k)); P.gear = A.s[0]; P.layer = A.s[2];
    traffic.reel(); const later = new Map(B.cars.map(q => [q.c, q])), seen = new Set(); for (const q of A.cars) { const o = later.get(q.c) || q, far = Math.hypot(o.X - q.X, o.Z - q.Z) > 6; seen.add(q.c); traffic.show(q.c, far ? q.X : mix(q.X, o.X, k), far ? q.Y : mix(q.Y, o.Y, k), far ? q.Z : mix(q.Z, o.Z, k), far ? q.a : turn(q.a, o.a, k), at); } for (const c of traffic.fleet) if (c.on && !seen.has(c)) traffic.hide(c); };
  return {
    // look at any moment on the tape without wiping what came after it
    seek(t) { at = Math.max(buf[0].t, Math.min(buf.at(-1).t, t)); paint(); }, get now() { return at ?? buf.at(-1)?.t; },
    clear, record, get room() { return buf.length > 1 ? (at ?? buf.at(-1).t) - buf[0].t : 0; }, get on() { return at !== null; },
    wound(time) { hurt.push({ t: time, s: hero.snap() }); if (hurt.length > 12) hurt.splice(1, 1); }, // called just before a knock changes the bodywork
    start() { if (buf.length < 4) return false; at = buf.at(-1).t; return true; },
    step(back) { // show the world as it was; returns the moment shown
      at = Math.max(buf[0].t, at - back); paint();
      const h = hurt.findIndex(q => q.t >= at); if (h >= 0) { hero.restore(hurt[h].s); hurt.length = h; } deb.undo(at); return at; },
    stop() { if (at === null) return null; const i = find(at), A = buf[i]; NUM.forEach((n, j) => P[n] = A.p[j]); SET.forEach((n, j) => P[n] = A.s[j]); const seen = new Set(); for (const q of A.cars) { const c = q.c; CAR.forEach((n, j) => c[n] = n === 'job' && q.st[j] ? { ...q.st[j] } : q.st[j]); c.J = q.J && { ...q.J }; c.jg = null; c.on = true; seen.add(c); traffic.locate(c); } for (const c of traffic.fleet) if (c.on && !seen.has(c)) traffic.hide(c); buf.length = i + 1; at = null; acc = 0; if (A.r && ride) for (const n of ['m', 't', 'bumps', 'said', 'mark', 'chat', 'hint']) ride[n] = A.r[n]; return A.t; }
  };
}
