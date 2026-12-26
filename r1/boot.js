// Runs before the game, in plain old JavaScript, so that even a browser too old for the game gets a proper message.
// It checks the browser, fetches the city with real progress, moves the little taxi along the kerb, and explains any failure.
(function () {
  var $ = function (i) { return document.getElementById(i); }, SIZE = 1.6e6, HOME = location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), done = false, failed = false, shown = 0, slow = 0;
  // how far along each step is, from timing a real load
  var AT = { 'Unfolding the map': .04, 'Painting facades': .36, 'Laying 70 km of streets': .52, 'Raising 3,900 buildings': .58, 'Merging the city': .7, 'Putting up lamps, trees and signboards': .75, 'Waking everyone up': .8, 'Starting the engine': .84, 'Dressing the streets': .87 };
  var WHY = {
    gl: ['She won’t start', 'This browser can’t draw 3D at the moment, and the whole city is 3D.', ['Turn on hardware (or graphics) acceleration in your browser’s settings, then restart the browser.', 'Or open this page in an up-to-date Chrome, Edge, Firefox or Safari.', 'Office computers sometimes block 3D. A phone usually works.']],
    old: ['She needs a newer road', 'This browser is too old to run the game.', ['Update your browser, or your phone’s system software, and come back.', 'Or open this page in an up-to-date Chrome, Edge, Firefox or Safari.']],
    net: ['Lost on the way', 'Part of the city did not arrive.', ['Check your connection, then try again.', 'Anything you have already saved is safe.']],
    lost: ['The engine cut out', 'Your device stopped the 3D graphics. This can happen when it is hot, busy or low on memory. Your map, rank and money are saved.', ['Closing other tabs and apps helps.', 'Low graphics is easier on the device.']],
    odd: ['She stalled', 'Something went wrong while the city was loading.', ['Try again. That is often enough.', 'If it happens twice, try another browser.']]
  };
  function at(f) { if (failed || f <= shown && shown) return; shown = f = Math.min(1, f); var c = $('ltaxi'), w = c && c.parentNode.clientWidth - c.clientWidth; if (!c) return; c.style.transform = 'translateX(' + Math.round(w * f) + 'px)'; c.parentNode.setAttribute('aria-valuenow', Math.round(f * 100)); }
  function fail(kind, detail) {
    if (failed) return; failed = true; clearTimeout(slow); var w = WHY[kind] || WHY.odd, i, li, L = $('fails');
    $('failh').textContent = w[0]; $('failp').textContent = w[1]; L.textContent = ''; for (i = 0; i < w[2].length; i++) { li = document.createElement('li'); li.textContent = w[2][i]; L.appendChild(li); }
    $('failx').textContent = detail && kind !== 'gl' && kind !== 'old' ? 'Detail: ' + String(detail).slice(0, 160) : ''; $('faillow').style.display = kind === 'lost' ? '' : 'none'; $('load').hidden = true; $('fail').hidden = false; $('failgo').focus();
  }
  var boot = window.__boot = { gl: '', at: at, fail: fail, get failed() { return failed; },
    step: function (t) { if (AT[t]) at(AT[t]); },
    ready: function () { done = true; clearTimeout(slow); at(1); } };
  $('failgo').onclick = function () { location.reload(); };
  $('faillow').onclick = function () { try { localStorage.setItem('khaali:q', '"low"'); } catch (e) { } location.reload(); };

  // 1. can this browser run it at all?
  if (!('noModule' in document.createElement('script')) || !window.HTMLScriptElement.supports || !HTMLScriptElement.supports('importmap') || !window.fetch || !Array.prototype.at) return fail('old');
  try { var g = document.createElement('canvas').getContext('webgl2'), x; if (!g) return fail('gl'); x = g.getExtension('WEBGL_debug_renderer_info'); boot.gl = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''); x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { return fail('gl'); }

  // 2. anything that breaks while loading gets explained. Later on the game looks after itself
  addEventListener('error', function (e) { if (!done && e.message && (!e.filename || e.filename.indexOf(HOME) === 0)) fail(/webgl/i.test(e.message) ? 'gl' : 'odd', e.message); });
  slow = setTimeout(function () { $('slow').hidden = false; }, 15000);

  // 3. the city itself, about 1.6 MB, with the taxi moving as it arrives
  boot.city = fetch('data/city.json').then(function (r) {
    if (!r.ok) throw new Error('city ' + r.status); if (!r.body || !r.body.getReader) return r.json(); var R = r.body.getReader(), T = new TextDecoder(), s = '', n = 0;
    return (function next() { return R.read().then(function (q) { if (q.done) return JSON.parse(s + T.decode()); n += q.value.length; s += T.decode(q.value, { stream: true }); at(.04 + .3 * Math.min(1, n / SIZE)); return next(); }); })();
  }); boot.city.catch(function (e) { fail('net', e.message); });

  // 4. the game
  var m = document.createElement('script'); m.type = 'module'; m.src = 'r1/js/game.js'; m.onerror = function () { fail('net', 'a game file did not load'); }; document.body.appendChild(m);
})();
