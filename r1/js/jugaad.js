// Jugaad: small scores for driving well in bad traffic. Different moves multiply each other; repeats are worth less.
// Ten quiet seconds on the move, or a neat drop-off, banks the chain. A crash or a rewind loses it.
export const MOVES = { near: ['Near miss', 50], squeeze: ['Mirror squeeze', 100], corner: ['Clean corner', 40], stop: ['Smooth stop', 60], horn: ['Horn clears the way', 30] };
export const QUIET = 10, FADE = [1, .6, .4, .25];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function makeJugaad({ P, store, stopLine, tell, snd }) { // tell(event, data) draws it
  const S = { on: true, best: 0, total: 0, ...(store.get('jug') || {}) }, log = []; let chain = null, clock = 0;
  const save = () => store.set('jug', { on: S.on, best: S.best, total: S.total });
  const value = () => chain ? Math.round(chain.sum * chain.kinds.size / 5) * 5 : 0;
  const add = kind => { if (!S.on || P.hold) return; if (!chain) chain = { sum: 0, kinds: new Set(), n: {}, left: QUIET }; const k = chain.n[kind] = (chain.n[kind] || 0) + 1, pts = Math.round(MOVES[kind][1] * FADE[Math.min(k, FADE.length) - 1] / 5) * 5, fresh = !chain.kinds.has(kind); chain.sum += pts; chain.kinds.add(kind); chain.left = QUIET; log.push([clock, kind, pts, chain.kinds.size]); snd.tone(520 * 1.122 ** (chain.kinds.size * 2 + Math.min(3, k)), .12, fresh ? .1 : .06); tell('add', { text: MOVES[kind][0], pts, mult: chain.kinds.size, value: value(), first: S.total === 0 && !S.told }); S.told = 1; };
  const bank = why => { if (!chain) return 0; const v = value(), best = v > S.best; S.total += v; if (best) S.best = v; const m = chain.kinds.size; chain = null; save(); snd.tone(780, .1, .08); setTimeout(() => snd.tone(1170, .22, .08), 80); log.push([clock, 'bank', v, m]); tell('bank', { value: v, best: best && v >= 200, why }); return v; };
  const lose = () => { if (!chain) return; const v = value(); chain = null; log.push([clock, 'lost', v]); tell('lose', { value: v }); };

  // ---- watching for each move
  let turn = null, brake = null, hornT = -99; const asked = [];
  const pass = (c, dt) => { // a vehicle beside the taxi: remember how close it came, score once it is behind or gone ahead
    if (Math.abs((c.y || 0) - P.y) > 2) { c.jg = null; return; }
    const px = Math.sin(P.a), pz = Math.cos(P.a), dx = c.X - P.x, dz = c.Z - P.z, al = dx * px + dz * pz, la = Math.abs(dx * pz - dz * px), h = Math.abs(c.fx * px + c.fz * pz), half = h * c.len / 2 + (1 - h) * c.w / 2 + 1.95, gap = la - .75 - (h * c.w / 2 + Math.sqrt(1 - Math.min(1, h * h)) * c.len / 2), rel = Math.abs((c.fx * c.v - P.vx) * px + (c.fz * c.v - P.vz) * pz);
    if (Math.abs(al) < half) { const j = c.jg || (c.jg = { gap: 9, rel: 0, v: 0, t: 0, from: Math.sign(al) }); if (gap < j.gap) j.gap = gap; if (rel > j.rel) j.rel = rel; j.v = Math.max(j.v, Math.abs(P.v)); j.t += dt; }
    else if (c.jg) { const j = c.jg; c.jg = null; if (j.hit || Math.sign(al) === j.from || clock - (c.jt ?? -99) < 10 || j.gap < 0) return; if (j.gap < .42 && j.v > 2.8 && j.rel > 1.5) { c.jt = clock; add('squeeze'); } else if (j.gap < 1 && j.v > 5 && j.rel > 3) { c.jt = clock; add('near'); } }
  };
  const update = (dt, near) => {
    clock += dt; const v = Math.abs(P.v); if (!S.on) return;
    for (const c of near) if (c.on && (c.pd < 16 || c.jg)) pass(c, dt);
    // clean corner: a real turn, carried at speed, without squealing or touching anything
    const yr = Math.abs(P.yr); if (!turn && yr > .3 && P.v > 4) turn = { a: 0, s: Math.sign(P.yr), min: v, bad: 0, q: 0 }; if (turn) { turn.a += P.yr * dt * turn.s; turn.min = Math.min(turn.min, P.v); if (P.skid > 1.3 || P.lk || P.sf === 'paver') turn.bad = 1; turn.q = yr < .16 ? turn.q + dt : 0; if (turn.min < 3.4 || turn.a > 2.5) turn = null; else if (turn.q > .25) { if (turn.a > .95 && !turn.bad) add('corner'); turn = null; } }
    // smooth stop: from a decent speed to nothing, gently, where there was a reason to stop
    if (!brake && P.br && P.v > 7.5) brake = { worst: 0, t: 0 }; if (brake) { brake.t += dt; brake.low = Math.min(brake.low ?? 99, P.v); if (P.th && P.v > brake.low + 1.2) brake = null; } if (brake) { brake.worst = Math.max(brake.worst, -P.acc * (v > .8 ? 1 : 0)); if (P.lk || brake.t > 14 || P.v < -.3) brake = null; else if (v < .35) { const b = brake; brake = null; if (b.worst < (P.tb ? 7.4 : 6.2) && stopLine(near)) add('stop'); } }
    // the horn worked: someone who was in the way is not any more
    for (let i = asked.length; i--;) { const q = asked[i], c = q.c, dx = c.X - P.x, dz = c.Z - P.z, la = Math.abs(dx * Math.cos(P.a) - dz * Math.sin(P.a)); if (clock - q.t > 5 || !c.on) asked.splice(i, 1); else if (la > c.w / 2 + 1.05 && c.pd < 34) { asked.length = 0; if (clock - hornT > 12) { hornT = clock; add('horn'); } break; } }
    if (chain && !P.hold && v > 1) { chain.left -= dt; if (chain.left <= 0) bank(); }
  };
  return { S, log, update, add, bank, lose, get chain() { return chain; }, value, get left() { return chain ? clamp(chain.left / QUIET, 0, 1) : 0; },
    touched(c) { if (c?.jg) c.jg.hit = 1; if (turn) turn.bad = 1; }, asked(c) { const dx = c.X - P.x, dz = c.Z - P.z, la = Math.abs(dx * Math.cos(P.a) - dz * Math.sin(P.a)); if (la < c.w / 2 + .7 && c.pd < 26 && !asked.some(q => q.c === c)) asked.push({ c, t: clock }); },
    clear() { turn = brake = null; asked.length = 0; }, set(on) { S.on = on; if (!on) chain = null; save(); }, reset() { S.best = S.total = 0; chain = null; save(); } };
}
