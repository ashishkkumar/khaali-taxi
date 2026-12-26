// A driver's career: reputation, three ranks, what each one opens, and the five things the garage can fit.
export const RANKS = [
  { n: 'Naya Driver', at: 0, opens: 'Everyone starts here.' },
  { n: 'Pakka Driver', at: 90, opens: 'Passengers with demands. Please them for ₹40 extra.' },
  { n: 'Raja of the Road', at: 260, opens: 'Night shifts at one and a half times the fare, and racing the local from Churchgate.' }
];
export const HAPPY = 60, OKAY = 30, PLEASED = 90, CHAIN = 10, CHAINMAX = 60; // reputation for a ride, and points per reputation for a banked chain
export const ITEMS = [
  { id: 'horn', n: 'Musical horn', cost: 80, t: 'Plays a tune. More drivers make way.' },
  { id: 'covers', n: 'Seat covers', cost: 120, t: 'Forgives one bump a ride, and adds ₹10 to the tip.' },
  { id: 'lights', n: 'Roof lights', cost: 160, t: 'More people hail you, and closer by.' },
  { id: 'brakes', n: 'Better brakes', cost: 220, t: 'Bites sooner, stops shorter, locks later.' },
  { id: 'engine', n: 'Tuned engine', cost: 300, t: 'Pulls harder, and a little faster flat out.' }
];
export function makeCareer({ store, onRep, onRank }) {
  const old = store.get('career'), S = { rep: 0, own: [], off: [], seen: 0, ...(old || {}) }; let shift = null;
  // a driver from before there were ranks: every ride and banked chain already counts
  if (!old) { const p = store.get('purse'), j = store.get('jug'); S.rep = Math.round((p?.rides || 0) * 45 + (j?.total || 0) / CHAIN); }
  S.own = S.own.filter(i => ITEMS.some(q => q.id === i));
  const save = () => store.set('career', S), rankAt = r => { let k = 0; RANKS.forEach((q, i) => { if (r >= q.at) k = i; }); return k; };
  const carried = !old && rankAt(S.rep) > 0;
  const api = { S, carried, save, get rank() { return rankAt(S.rep); }, get name() { return RANKS[rankAt(S.rep)].n; }, get next() { return RANKS[rankAt(S.rep) + 1] || null; },
    // how far towards the next rank, 0 to 1
    get part() { const k = rankAt(S.rep), n = RANKS[k + 1]; return n ? S.rep / n.at : 1; },
    earn(n, why) { n = Math.round(n); if (n <= 0) return; S.rep += n; save(); onRep(n, why); },
    chain(v) { api.earn(Math.min(CHAINMAX, v / CHAIN), 'chain'); },
    // tell the player about a new rank once, when there is a quiet moment for it
    tell() { const k = rankAt(S.rep); if (k <= S.seen) return false; S.seen = k; save(); onRank(k); return true; },
    has: i => S.own.includes(i), on: i => S.own.includes(i) && !S.off.includes(i),
    buy(i) { if (!S.own.includes(i)) S.own.push(i); save(); }, flip(i) { S.off = S.off.includes(i) ? S.off.filter(q => q !== i) : [...S.off, i]; save(); },
    get shift() { return shift; }, startShift() { shift = { n: 0, of: 3, sum: 0 }; }, endShift() { const s = shift; shift = null; return s; },
    reset() { Object.assign(S, { rep: 0, own: [], off: [], seen: 0 }); shift = null; save(); } };
  return api;
}
