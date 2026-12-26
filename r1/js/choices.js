// Taxi driver decisions: who to stop for, which way to go, whether to jump the light, what to do about change, and what was left on the back seat.
// Each one is asked in a small panel by the mirror. Keys 1 to 3 or a tap answer it; driving on or saying nothing is an answer too.
import { signal } from './scenery.js';
const $ = i => document.getElementById(i), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- the people who put their hands up together. [name, looks, chat, demand, what they say getting in, the deal]
// deal: label and sub on the panel, tip added if they are pleased, flat or half fares, and what they say when they are turned down
const ST = (name, looks, chat, wish, first, deal) => [name, looks, chat, wish, first, deal];
export const STREET = {
  money: [
    ST('Mr Vakharia, in a suit', 'office', ['I bill by the minute. You’re costing me.', 'Is this the fast lane or the parking?'], 'hurry', 'Clock is running. Go, go, go!', { w: 'suit', l: 'Suit, running late', s: '₹60 extra if you’re quick', tip: 60, no: 'I am noting your number plate!', bye: 'On time. Here. Don’t tell the others what I pay.' }),
    ST('Builder Bhatija', 'shirt', ['He’s not a goat. He’s an investment.', 'Don’t look at him. He gets ideas.'], 'smooth', 'Me and Raja. He hates bumps.', { w: 'goat', l: 'Man with a goat', s: '₹80 extra, if the goat is happy', tip: 80, goat: 1, no: 'Raja will remember this!', bye: 'Raja likes you. He ate only half the seat.' })],
  heart: [
    ST('Kabir, with ₹40', 'student', ['I’ll pay you back. When I’m a doctor. Or an actor.', 'Is that your lunch? It smells amazing.'], null, 'Really? For forty? Bhaiya, you’re the best.', { w: 'student', l: 'Student', s: 'Has ₹40. Exactly ₹40', wet: 'Wet student', flat: 40, rep: 1, no: 'It’s okay, bhaiya. I like walking.', bye: 'Forty rupees. I counted it twice. Thank you, bhaiya.' }),
    ST('Nana Joshi', 'kurta', ['Fifty-one years I’ve carried her lunch. She still says less salt.', 'I walked this road when it had trams.'], null, 'Slowly, beta. The dal is hot.', { w: 'nana', l: 'Nana with a tiffin', s: 'Meter fare, not a rupee more', exact: 1, rep: 1, no: 'No matter. She likes it cold also.', bye: 'Exact fare. And one puri. You’re too thin.' })],
  odd: [
    ST('Shanta Mavshi, six bags', 'sari', ['Careful, that bag is glass. That one also.', 'This is only the small shopping.'], null, 'One, two, three… where’s the sixth? Oh, I’m sitting on it.', { w: 'aunty', l: 'Aunty with six bags', s: '₹20 extra. Heavy, very heavy', tip: 20, heavy: 1, rep: 1, no: 'May your horn never work again!', bye: 'Take this. Mango pickle. Don’t open it in the taxi.' }),
    ST('Trumpeter Tutu', 'shirt', ['The groom ran away. The band did not.', 'Drive with style and I’ll play you something.'], null, 'I have half the fare and a full trumpet.', { w: 'trumpet', l: 'Man with a trumpet', s: 'Half fare, plus music', half: 1, tune: 1, rep: 1, no: 'Paaaaa-pa. That was the sad one.', bye: 'Half now. The other half was art.' })]
};
// they have lived here for ever, and they know every shortcut that isn't one
const KNOWS = new Set(['Mrs Pinto', 'Tai', 'Professor Kulkarni', 'Mr Batliwala', 'Ganesh the Plumber', 'Nana Joshi', 'Shanta Mavshi, six bags']), CALM = new Set(['Mrs Pinto', 'Tai', 'Professor Kulkarni', 'Mr Batliwala', 'Nana Joshi', 'Shanta Mavshi, six bags', 'Ustad Karim', 'Caterer Dhondu', 'New Mummy', 'Podcast Pooja', 'Builder Bhatija']);
const SEA = 250, LANES = 200, FINE = 50;
const ITEM = {
  phone: { n: 'A phone', q: 'On the back seat, ringing. It says “Mummy”.', keep: 'Keep it', kept: 'Sold at the bazaar. ₹80', back: ['You came back! My whole life is in this. And 4,000 photos of my cat.', 30, 25] },
  umbrella: { n: 'An umbrella', q: 'On the back seat. A good one, too.', keep: 'Keep it', kept: 'It has a hole. Of course it has', back: ['My umbrella! This is the ninth one. First one I’ve seen twice.', 15, 20] },
  envelope: { n: 'An envelope', q: 'On the back seat. It feels like cash.', keep: 'Open it. Keep it', back: ['All there. I counted twice. Sorry. Habit.', 20, 40] }
};

export function makeChoices({ hush = () => false, P, net, ex, crowd, snd, say, toast, store, career, street, dash, touch, wet }) {
  const seen = store.get('deeds'), deeds = { n: {}, log: [], ...(seen && typeof seen === 'object' && !Array.isArray(seen) ? seen : {}) };
  const note = (what, ans, who) => { const k = what + ':' + ans; deeds.n[k] = (deeds.n[k] || 0) + 1; deeds.log.push([what, ans, who]); if (deeds.log.length > 60) deeds.log.shift(); store.set('deeds', deeds); };
  // cards dealt from a small pack, so nothing comes up three times running
  const deck = (cards, first) => { let d = first ? [...shuffle(cards), first] : []; return () => { if (!d.length) d = shuffle(cards); return d.pop(); }; };
  const midDeck = deck(['route', 'jaldi', 'route', 'jaldi', 'jaldi', ''], 'route'), endDeck = deck(['change', '', 'left', ''], 'change'), handDeck = deck([1, 0, 1, 0], 1), itemDeck = deck(['phone', 'umbrella', 'envelope']);
  let time = 0, q = null, mid = '', J = null, R = null, hands = null, handed = false, left = null, errand = null, change = null, hunt = 0, later = [], cops = [], told = store.get('told1') || 0;
  const after = (s, f) => later.push([time + s, f]), earn = (n, why) => n > 0 && career.earn(n, why), tell = (who, t, s = 4) => { if (ex.ride) ex.ride.said = ex.ride.t; say(who, t, s); };

  // ---- the panel
  const box = $('ask'), row = $('aska');
  const shut = () => { q = null; box.hidden = true; }, ask = o => { q = { ...o, left: o.t || 0, at: time }; $('askn').textContent = o.who; $('askq').textContent = o.q; row.replaceChildren(...o.a.map(([l, s], i) => { const b = document.createElement('button'), k = document.createElement('kbd'), t = document.createElement('span'); k.textContent = i + 1; t.textContent = l; b.append(k, t); if (s) { const e = document.createElement('small'); e.textContent = s; t.append(e); } b.onpointerdown = e => { e.preventDefault(); answer(i); }; b.onclick = () => answer(i); return b; })); $('askt').hidden = !o.t; $('askb').style.transform = 'scaleX(1)'; box.dataset.n = o.a.length; box.hidden = false; box.classList.remove('pop2'); void box.offsetWidth; box.classList.add('pop2'); if (!o.still) dash.talk(o.who, Math.min(3, .5 + o.q.length * .06)); snd.click(.06); if (!told && !touch) { told = 1; store.set('told1', 1); toast('Answer with 1, 2 or 3. Or say nothing.'); } };
  const answer = i => { if (!q || i >= q.a.length) return false; const o = q; shut(); snd.click(.12); o.done(i); return true; };

  // ---- 1. several hands go up
  const deal = P_ => { // called when the street needs a passenger; true if a group was put out instead
    if (handed || career.shift || errand || ex.rides < 1) return false; handed = true; if (!handDeck()) return false;
    hands = ex.group(P_, shuffle([pick(STREET.money), pick(STREET.heart), pick(STREET.odd)])); return !!hands; };
  const ahead = h => (h.x - P.x) * Math.sin(P.a) + (h.z - P.z) * Math.cos(P.a);
  const street3 = () => { const g = hands; if (!g) return; const L = g.list.filter(h => ex.hails.includes(h)); if (!L.length) { hands = null; if (q?.hands) shut(); return; }
    const d = Math.min(...L.map(h => Math.hypot(h.x - P.x, h.z - P.z))), on = P.v > -1 && Math.max(...L.map(ahead)) > -3;
    if (!g.asked && d < 62 && on && ahead(L[0]) > 0 && !q && $('found').hidden) { g.asked = 1; L.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); ask({ who: 'Three hands go up.', q: 'Room for one.', still: 1, hands: 1, a: L.map(({ who: [, , , , , d] }) => [d.wet && wet() > .4 ? d.wet : d.l, d.s]), done: i => { g.pick = L[i]; for (const h of L) if (h !== g.pick) { h.p.pose = 0; h.pin.visible = false; } toast(`Stop beside the ${g.pick.who[5].w}`); } }); }
    else if (g.asked && !on && d > 9) { const h = g.pick || pick(L); if (q?.hands) shut(); note('hands', 'passed', h.who[0]); say(h.who[0], g.pick ? 'Arre! You pointed at me!' : h.who[5].no, 3.5); hands = null; ex.forget(g.list); } };
  const taken = (h, rest) => { if (!h.grp) return; if (q?.hands) shut(); hands = null; note('hands', h.who[5].w, h.who[0]); const o = pick(rest.filter(r => r.grp === h.grp)); if (o) say(o.who[0], o.who[5].no, 3); };

  // ---- a new ride: at most one question on the way
  const board = r => { handed = false; drop('board'); const w = r.wish?.k; mid = ex.rides < 1 ? '' : midDeck(); if (mid === 'route' && (w || r.mark < 480)) mid = 'jaldi'; if (mid === 'jaldi' && (CALM.has(r.who[0]) || w === 'smooth' || w === 'quiet')) mid = w || r.mark < 480 ? '' : 'route'; J = R = null; r.direct = r.mark * 1.3;
    if (r.who[5]?.goat) after(2.4, bleat);
    if (left) { const L = left, n = r.who[0]; left = null; after(9, () => { if (ex.ride !== r) return; dash.item = null; if (L.k === 'umbrella') tell(n, 'Somebody left an umbrella. Finders keepers, no?', 4.5); else if (L.k === 'phone') { snd.ring(); tell(n, 'Your phone says “Mummy”. I told her you’re driving.', 4.5); } else tell(n, 'There was an envelope here? No, no. Never saw it.', 4.5); }); }
    else if (ringing) { ringing = 0; after(12, () => { if (ex.ride !== r) return; snd.ring(); tell(r.who[0], 'Why is there a ringing in your glovebox?', 4.5); }); } };
  let ringing = 0; const bleat = () => { snd.bleat(); };

  // ---- 2. the way there
  const seaE = net.E.filter(e => e.name === 'Marine Drive' && !e.x), seaD = (x, z) => { let d = 1e9; for (const e of seaE) for (const s of [0, e.L / 2, e.L]) { const p = net.at(e, s); d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; };
  const askRoute = r => { mid = ''; const here = seaD(P.x, P.z), sea = here < 500 || seaD(r.to.x, r.to.z) < 300 && here < 900, A = [];
    if (sea) A.push(['Along the sea', 'Slow and lovely', 'sea']); A.push(['Through the lanes', 'Quick, if you’re careful', 'lanes'], ['“A shortcut”', 'It isn’t. But the meter runs', 'long']); if (!sea) A.push(['You tell me', 'Swallow your pride', 'tell']);
    ask({ who: r.who[0], q: pick(['Which way are you going?', 'Which road will you take?', 'So. Which way?']), t: 9, a: A, done: i => { if (ex.ride !== r) return; const k = i < 0 ? '' : A[i][2]; note('route', k || 'silent', r.who[0]); if (!k) return tell(r.who[0], KNOWS.has(r.who[0]) ? 'No answer. I’ll watch the road, then.' : 'Okay. Strong, silent type.', 3.5); if (k === 'tell') { r.hint = 1; return tell(r.who[0], `A taxi driver who asks! ${r.to.n}. I’ll point.`, 5); } R = { k, m: 0, b: r.bumps }; tell(r.who[0], k === 'sea' ? 'Haan, the sea. Open the window.' : k === 'lanes' ? 'Lanes? Okay. Breathe in.' : KNOWS.has(r.who[0]) ? 'A shortcut. Hm. I’ve lived here sixty years.' : 'Wah, a shortcut! Real local knowledge.', 4); } }); };
  const road = (dt, r) => { if (!R || R.done || R.k === 'long') return; const e = P.road?.e; if (!e || P.road.margin > 1) return; if (R.k === 'sea' ? e.name === 'Marine Drive' : e.c >= 3 && !e.deck) R.m += Math.abs(P.v) * dt;
    if (R.k === 'sea' && R.m >= SEA) { R.done = 1; r.bonus = (r.bonus || 0) + 30; tell(r.who[0], pick(['Look at that. Worth every minute.', 'I live in this city. I never look at it.']), 4); }
    if (R.k === 'lanes' && R.m >= LANES) { R.done = 1; if (r.bumps - R.b < 2) { r.bonus = (r.bonus || 0) + 25; tell(r.who[0], 'Even my uncle doesn’t know this lane. He’s a postman.', 4); } else tell(r.who[0], 'Quick, yes. My teeth are still in the last lane.', 4); } };
  // the line on the passenger's slip
  const slip = () => R && !R.done ? R.k === 'sea' ? `By the sea: ${Math.floor(R.m / 10) * 10} of ${SEA} m` : R.k === 'lanes' ? `In the lanes: ${Math.floor(R.m / 10) * 10} of ${LANES} m` : 'The “shortcut”' : '';

  // ---- 3. jaldi, bhaiya!
  const light = () => { const r = P.road; if (!r || P.layer || r.e.deck) return null; const n = net.at(r.e, r.s), c = n.tx * Math.sin(P.a) + n.tz * Math.cos(P.a); if (Math.abs(c) < .8 || r.e.o && c < 0) return null; const f = c > 0; return { e: r.e, f, g: r.e.g[f ? 1 : 0], left: f ? r.e.L - r.s : r.s }; };
  const endJ = () => { if (J?.cop) { const c = J.cop; cops.push([c, time + 14]); } if (q?.jaldi) shut(); J = null; };
  const jaldi = (dt, r) => { const n = r.who[0], l = light();
    if (!J) { if (mid !== 'jaldi' || q || r.t < 6 || !l || !(l.g >= 0) || l.left < 24 || l.left > 62 || P.v < 5 || signal(l.g, time) !== 0 || signal(l.g, time + l.left / P.v + 1.5) !== 0) return; mid = ''; J = { ...l, t: 0, held: 0, said: -1 };
      if (Math.random() < .4) { const s = l.f ? -1 : 1, p = net.at(l.e, l.f ? l.e.L - 5 : 5, s * (l.e.w / 2 + 1)), m = net.near(p.x, p.z, 0); if (m && m.margin > .3) J.cop = crowd.still(p.x, p.z, Math.atan2(-p.tx * (l.f ? 1 : -1), -p.tz * (l.f ? 1 : -1)), 0, 'police', .165, { watch: 1, brolly: false }); }
      ask({ who: n, q: pick(['Jaldi, bhaiya! Nobody’s looking. Jump it!', 'Red is only a suggestion. Go, go!', 'It’s empty! Jump it, bhaiya!']), t: 6, jaldi: 1, a: [['Hold tight', 'Jump it for a tip'], ['Red is red', 'Hold your nerve']], done: i => { if (J) J.said = i; if (i === 0) tell(n, 'Yes! This is why I take taxis!', 2.5); if (i === 1) tell(n, 'Fine. I’ll grow old here.', 2.5); } }); return; }
    J.t += dt; const st = signal(J.g, time), v = Math.abs(P.v); if (l && l.e === J.e && l.f === J.f) J.left = l.left;
    if (P.road?.e !== J.e && v > 2.5) { if (J.left < 18 && st === 0) { note('jaldi', 'jumped', n); if (J.cop) { snd.whistle(); const f = ex.fine(FINE); toast(f ? `Constable! Challan: ₹${f}` : 'Constable! Only a warning', 'bad'); tell(n, pick(['I never said jump. I was asleep.', 'Driver, how could you?']), 4); } else { r.bonus = (r.bonus || 0) + 30; tell(n, J.said === 1 ? 'You said red is red! I like you.' : pick(['Shabash! That’s ₹30 more on the tip.', 'Ha! Did you see his face? ₹30 extra.']), 3.5); } } return endJ(); }
    if (v < .8 && J.left < 26) J.held = 1;
    if (st === 2) { if (J.held) { note('jaldi', 'held', n); earn(10, 'held your nerve'); tell(n, J.said === 0 ? '“Hold tight,” he says. For what?' : J.cop ? 'Oh. There was a constable. Good thing I told you to wait.' : pick(['Green. Happy? My tea is cold.', 'See, we lived. Barely.']), 3.5); } return endJ(); }
    if (J.t > 45 || J.left > 95) endJ(); };

  // ---- 4 and 5. at the kerb: no change, or something left behind
  const arrive = (r, fare, tip, man) => { mid = ''; endJ(); const out = {}, n = r.who[0], long = R?.k === 'long' && r.m > r.direct * 1.35; if (r.who[5]?.goat) bleat();
    if (long) { if (KNOWS.has(n)) { note('route', 'caught', n); Object.assign(out, { fare: Math.min(fare, Math.round(31 + Math.max(0, r.direct / 1000 - 1.5) * 21)), tip: 0, rep: 0, line: 'Sixty years, I told you. This is the real fare.' }); } else { out.tip = tip + 15; out.line = 'So many turns! You really know this city.'; } } else if (R?.k === 'sea' && !R.done) out.line = 'Nice drive. Where was the sea?'; R = null;
    if (career.shift || out.line || ex.rides < 1) return out; const total = fare + tip, bill = Math.ceil(total / 50) * 50, owe = 10 - total % 10, k = endDeck();
    if (k === 'change' && total % 10 && owe > 2) { out.quiet = 1; const x = P.x, z = P.z; change = { x, z, owe, n }; ask({ who: n, q: `I only have ₹${bill}. You owe me ₹${bill - total}.`, t: 10, change: 1, a: [['Round it down', `Lose ₹${10 - owe}`], ['Offer a toffee', `Keep the last ₹${owe}`], ['Hunt for coins', 'Exact, but slow']], done: i => settle(i) }); }
    else if (k === 'left' && man) left = { k: itemDeck(), p: man, who: r.who, to: r.to, t: 0, wait: 1 };
    return out; };
  const settle = i => { const c = change; change = null; if (!c) return; note('change', ['rounded', 'toffee', 'hunted'][i] || 'drove off', c.n);
    if (i === 0) { ex.pay(10 - c.owe); earn(12, 'fair driver'); say(c.n, pick(['Rounding down? In this city? I’m telling everyone.', 'Keep this up and you’ll be poor. And loved.']), 4); }
    else if (i === 1) { ex.gain(c.owe); snd.noise(.06, 3000, .12, 'bandpass'); if (KNOWS.has(c.n)) say(c.n, 'A toffee. I had teeth when this fare was fair.', 4); else { earn(4, 'toffee'); say(c.n, pick(['Ooh, orange. Fine. We’re even.', 'My dentist thanks you.']), 4); } }
    else if (i === 2) { hunt = 4.6; P.hold = 1; toast('Under the seat… behind the idol…'); for (let j = 0; j < 9; j++) after(.3 + j * .45, () => snd.tone(2100 + Math.random() * 1300, .07, .05)); after(2, () => snd.honk(.1, .9, .3)); after(3.2, () => snd.honk(.14, .7, .5)); after(4.6, () => { const lucky = Math.random() < .3; earn(8, 'exact change'); if (lucky) ex.gain(10); say(c.n, `Exact, to the rupee. ${lucky ? 'And look, a tenner under the mat. Yours.' : 'I aged a little, but thank you.'}`, 4); }); }
    else { ex.gain(c.owe); say(c.n, `Oye! My ₹${c.owe}! Oye!`, 3.5); } };

  const hand = () => errand && `${errand.n}, ${Math.max(10, Math.round(Math.hypot(errand.to.x - P.x, errand.to.z - P.z) / 10) * 10)} m back`;
  const find = L => { const I = ITEM[L.k], n = L.who[0]; if (L.k === 'phone') snd.ring(); const rain = wet() > .4; const A = [['Turn back', `${n} is still there`, 'back'], [I.keep, '', 'keep']]; if (L.k === 'envelope') A.push(['Give it to the constable', 'His problem now', 'police']); if (L.k === 'umbrella' && rain) A.push(['Give it to someone wet', 'It’s pouring', 'gift']);
    ask({ who: I.n + '.', q: I.q, t: 10, still: 1, a: A, done: i => { const k = i < 0 ? '' : A[i][2]; note(L.k, k || 'left it', n);
      if (!k) return toast('You leave it there'); left = null;
      if (k === 'back') { errand = { n, k: L.k, p: L.p, hint: 1, who: L.who, to: { id: 'back', x: L.p.x, z: L.p.z }, t: 0 }; L.p.pose = 5; L.p.watch = 1; street.pin(L.p.x, L.p.z); $('job').hidden = false; $('jobw').textContent = 'Take it back'; $('jobq').textContent = `${n} left ${I.n.toLowerCase()}.`; $('jobx').textContent = ''; return; }
      dash.item = null;
      if (k === 'police') { earn(10, 'handed it in'); snd.whistle(); say('Constable', 'Very honest. I will definitely return it. Definitely.', 4.5); }
      else if (k === 'gift') { earn(20, 'kind'); say('Someone very wet', 'For me? Bhaiya, may your engine always start.', 4.5); }
      else if (L.k === 'phone') { ex.gain(80); ringing = 1; toast(I.kept, 'big'); after(3, () => say('You, to yourself', 'The wallpaper was their mother. Don’t think about it.', 4.5)); }
      else if (L.k === 'umbrella') toast(I.kept);
      else { const u = Math.random(); if (u < .4) { ex.gain(250); toast('₹250 in old notes', 'big'); after(3, () => say('You, to yourself', '“School fees”, it says on the back. Hm.', 5)); } else if (u < .7) { toast('Forty lottery tickets. Last year’s.'); } else { ex.gain(100); toast('₹100, and a letter', 'big'); after(3, () => say('The letter', '“Dear driver, I knew it. I have your number plate.”', 5)); } } } }); };
  const drop = why => { if (!errand) return; street.pin(null); errand.p.pose = 0; const e = errand; errand = null; dash.item = null; if (why === 'board') note(e.k, 'gave up', e.n); else $('job').hidden = true; };

  // ---- every step of the drive
  const update = (dt, t) => { if (t < time) { for (const l of later) l[0] -= time - t; } time = t; const r = ex.ride; P.cargo = r?.who[5]?.heavy ? 1 : 0; if (P.cargo) P.load = .05;
    for (let i = later.length; i--;) if (time >= later[i][0]) later.splice(i, 1)[0][1](); if (hunt > 0 && (hunt -= dt) <= 0) P.hold = 0;
    while (cops.length && time >= cops[0][1]) crowd.gone(cops.shift()[0]);
    if (q?.t) { q.left -= dt; $('askb').style.transform = `scaleX(${Math.max(0, q.left / q.t).toFixed(3)})`; if (q.left <= 0) { const o = q; shut(); o.done(-1); } }
    if (change && q?.change && Math.hypot(P.x - change.x, P.z - change.z) > 9) { const o = q; shut(); o.done(-1); }
    if (r && !r.script && !ex.busy) { if (mid === 'route' && !q && r.t > 6 && r.t - r.said > 1 && $('found').hidden) askRoute(r); jaldi(dt, r); road(dt, r); }
    if (!r) street3();
    if (left?.wait && !r && !ex.busy && !hush()) { left.t += dt; const d = Math.hypot(P.x - left.p.x, P.z - left.p.z); if (d > 45 && !q && $('found').hidden && !hands?.asked) { left.wait = 0; dash.item = left.k; find(left); } }
    if (errand && !r) { errand.t += dt; const d = Math.hypot(P.x - errand.to.x, P.z - errand.to.z); $('jobd').textContent = d < 9 ? 'Here! Stop' : hand(); if (d < 9 && Math.abs(P.v) < 1.2) { const e = errand, [line, sum, rep] = ITEM[e.k].back; drop('done'); ex.gain(sum); earn(rep, 'honest driver'); note(e.k, 'returned', e.n); say(e.n, line, 5); toast(`₹${sum} for your trouble`, 'big'); snd.slap(); } else if (errand.t > 240) { say(errand.n, 'I’ve gone home, bhaiya. Never mind.', 4); drop('late'); } } };
  const clear = () => { shut(); if (J?.cop) crowd.gone(J.cop); for (const c of cops) crowd.gone(c[0]); cops = []; J = R = null; mid = ''; hands = null; handed = false; left = change = null; later = []; ringing = 0; if (hunt > 0) P.hold = 0; hunt = 0; drop('quit'); dash.item = null; P.cargo = 0; };
  return { shut, update, clear, ask, answer, board, arrive, taken, deal, slip, deeds, get on() { return !!q; }, get q() { return q; }, get errand() { return errand; }, get hands() { return hands; }, get J() { return J; }, get R() { return R; }, get left() { return left; }, find: k => { left.k = k || left.k; }, keeps: p => left?.p === p || errand?.p === p, force(m) { mid = m; },
    bumped(r) { if (r.who[5]?.goat) { bleat(); tell('Raja', pick(['Mehhh!', 'Meh. Meh-eh-eh.', 'MEHHH.']), 2.5); return true; } return q ? true : false; },
    scored(r) { if (r?.who[5]?.tune && time - (r.tuneT ?? -99) > 9) { r.tuneT = time; snd.fanfare(); } },
    reset() { deeds.n = {}; deeds.log = []; store.set('deeds', null); store.set('told1', null); } };
}
