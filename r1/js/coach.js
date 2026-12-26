// Teaches a new player one control at a time, when it is first useful. Each lesson goes away as soon as it has been done.
// People with an older save never see it. What has been learnt is kept in 'khaali:coach'.
const $ = i => document.getElementById(i);
export const LESSONS = ['go', 'steer', 'brake', 'horn', 'ask', 'map', 'pause'];
// keys, words for a keyboard, words for a touch screen, what glows
const SAY = {
  go: [['↑', 'W'], 'Drive', 'Hold Go to drive', '[data-k=up]'],
  steer: [['←', '→'], 'Steer (or A and D)', 'Hold an arrow to steer. Slide your thumb to swap sides', '[data-k=l],[data-k=r]'],
  brake: [['↓', 'S'], 'Brake, and stop beside them', 'Hold Brake, and stop beside them', '[data-k=dn]'],
  horn: [['H'], 'Horn: ask the traffic to move', 'Horn asks the traffic to move', '[data-k=horn]'],
  ask: [['E'], 'Puzzled? Ask your passenger for a hint', 'Puzzled? Tap the paper slip for a hint', '#job'],
  map: [['M'], 'Open the map of everywhere you’ve been', 'Tap the small map to open it', '#map'],
  pause: [['Esc'], 'Pause. Every control is listed there', 'Tap the meter to pause. Every control is listed there', '#meter']
};
const NEED = { go: .5, steer: .45, brake: .3 }, STAY = 8; // seconds of real use that count as learnt; how long the optional ones wait
export function makeCoach({ store, touch }) {
  let known = store.get('coach'), now = null, left = 0, rest = 0, free = 0; if (!Array.isArray(known)) known = null; const used = {};
  const glow = (sel, b) => { for (const e of document.querySelectorAll(sel)) e.classList.toggle('want', b); };
  const hide = () => { if (!now) return; glow(SAY[now][3], false); now = null; $('coach').hidden = true; };
  const learnt = k => { if (known && !known.includes(k)) { known.push(k); store.set('coach', known); } if (now === k) { hide(); rest = 1.2; } };
  const show = k => { hide(); now = k; left = STAY; const [keys, kb, tp, sel] = SAY[k], e = $('coach'); e.replaceChildren(); if (!touch) for (const c of keys) { const b = document.createElement('kbd'); b.textContent = c; e.append(b); } const t = document.createElement('span'); t.textContent = touch ? tp : kb; e.append(t); e.hidden = false; if (touch) glow(sel, true); };
  return {
    get on() { return !!known && known.length < LESSONS.length; }, get now() { return now; }, get known() { return known; },
    start() { if (!known) { known = []; store.set('coach', known); } }, // a brand new player
    reset() { hide(); known = null; store.set('coach', null); }, hide, learnt,
    // c: st, th, br (what the player is pressing), v, driving (the taxi is theirs), story, stop (metres to a stop), jam, puzzled, calm (nothing else needs reading)
    update(dt, c) {
      if (!known || known.length >= LESSONS.length) return; const has = k => known.includes(k);
      for (const [k, x] of [['go', c.th], ['steer', c.st], ['brake', c.br]]) if (x && !has(k)) { used[k] = (used[k] || 0) + dt; if (used[k] > NEED[k]) learnt(k); }
      if (!c.driving) { hide(); return; } if (!c.story) free += dt; if (rest > 0) { rest -= dt; return; }
      const want = !has('go') ? 'go' : !has('steer') ? 'steer' : !has('brake') && c.stop < 60 && c.v > 1.5 ? 'brake' : !c.calm ? null : !has('horn') && c.jam ? 'horn' : c.story ? null : !has('ask') && c.puzzled ? 'ask' : !has('map') && free > 22 ? 'map' : !has('pause') && has('map') && free > 60 ? 'pause' : null;
      if (now && (now === 'go' || now === 'steer' || now === 'brake')) { if (want !== now) want ? show(want) : hide(); return; }
      if (now) { if (!c.calm || want && !NEED[now] && NEED[want]) return hide(); if ((left -= dt) <= 0) { const k = now; learnt(k); rest = 6; } return; }
      if (want) show(want);
    }
  };
}
