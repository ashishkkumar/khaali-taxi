// Frame counter: what the screen is really doing, and a 20-second night test with one line to report.
const TEST = 20, SETTLE = 1.5;
export function makeGauge($, canvas, info) { // info(): { tris, sharp, q, w, h }
  const t = new Float32Array(1200); let n = 0, i = 0, on = false, shown = 0, run = null; const el = $('gauge');
  const stats = a => { const s = Float32Array.from(a).sort(); let sum = 0; for (const v of s) sum += v; return { avg: 1000 / (sum / s.length), low: 1000 / s[Math.min(s.length - 1, Math.floor(s.length * .99))], late: s.filter(v => v > 20).length / s.length }; };
  const show = b => { on = b; el.hidden = !b; if (!b) run = null; $('gt').disabled = false; n = i = 0; };
  const cap = q => ({ low: 'Low', mid: 'Medium', high: 'High' })[q];
  $('gx').onclick = () => { show(false); canvas.focus(); }; $('gt').onclick = () => { run = { t: 0, a: [], sharp: 1 }; $('gt').disabled = true; $('gr').textContent = ''; canvas.focus(); };
  const api = { last: null, show, get on() { return on; }, get testing() { return !!run; },
    frame(ms, live) { if (!on) return; if (!live || ms > 1000) return; t[i] = ms; i = (i + 1) % 300; n = Math.min(300, n + 1); shown += ms;
      if (run) { run.t += ms / 1000; if (run.t > SETTLE) { run.a.push(ms); run.sharp = Math.min(run.sharp, info().sharp); } if (run.t > TEST + SETTLE) { const s = stats(run.a), f = info(); $('gr').textContent = `Average ${Math.round(s.avg)}, slowest ${Math.round(s.low)}. ${cap(f.q)}, ${f.w} × ${f.h}, sharpness ${Math.round(run.sharp * 100)}%.`; api.last = { ...s, frames: run.a.length }; run = null; $('gt').disabled = false; $('gt').textContent = 'Test again'; } else $('gt').textContent = `Keep driving: ${Math.max(0, Math.ceil(TEST + SETTLE - run.t))} s`; }
      if (shown < 400 || n < 5) return; shown = 0; const s = stats(t.subarray(0, n)), f = info(); $('gf').textContent = Math.round(s.avg); $('gl').textContent = Math.round(s.low); $('gs').textContent = Math.round(f.sharp * 100) + '%'; $('gn').textContent = (f.tris / 1e6).toFixed(2) + ' million'; } };
  return api; }
