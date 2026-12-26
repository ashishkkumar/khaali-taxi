// What the garage bolts on. Everything hangs off the taxi itself, so it leans, bounces and falls off with it.
import * as THREE from 'three';
import { GB, C } from './geo.js';
import { K } from './cars.js';
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function makeFittings(hero) {
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe2e4', metalness: 1, roughness: .18, side: THREE.DoubleSide }), G = f => { const g = new GB(); f(g); return g.geo(); };
  const bx = (g, x, y, z, hx, hy, hz, c = K.W) => g.box(x, y, z, hx, hy, hz, 1, 0, c, 0), grp = to => { const g = new THREE.Group(); g.visible = false; to.add(g); return g; }, add = (geo, m, to, cast = false) => { const q = new THREE.Mesh(geo, m); q.castShadow = cast; q.receiveShadow = true; to.add(q); return q; };
  const roof = hero.parts['Roof carrier'].o, all = { horn: [], covers: [], lights: [], brakes: [], engine: [] };

  // two chrome trumpets on the front edge of the roof
  { const g = grp(hero.body); all.horn.push(g); for (const [x, l] of [[-.15, .4], [.1, .3]]) { const t = add(new THREE.LatheGeometry([[.012, 0], [.014, l * .55], [.022, l * .75], [.04, l * .92], [.066, l], [.06, l]].map(p => new THREE.Vector2(...p)), 18), chrome, g, true); t.rotation.x = Math.PI / 2; t.position.set(x, 1.5, .4 - l); } add(G(q => { for (const x of [-.15, .1]) for (const z of [.08, .24]) bx(q, x, 1.468, z, .012, .025, .012, K.dark); }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), g); }

  // flowered velvet over both seats, and pom-poms along the windows
  { const g = grp(hero.body), tex = canvas(256, 256, (c, w) => { c.fillStyle = '#9c1230'; c.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + (j % 2 ? 48 : 16), y = j * 64 + 32; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.fillStyle = '#f3b52e'; c.beginPath(); c.arc(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 7, 0, 7); c.fill(); } c.fillStyle = '#fff0d0'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } c.strokeStyle = '#f3b52e'; c.lineWidth = 7; c.strokeRect(4, 4, w - 8, w - 8); });
    all.covers.push(g); const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .95, emissive: '#fff', emissiveMap: tex, emissiveIntensity: .16 }); for (const [y, z, h, d] of [[.94, -.18, .44, .17], [.935, -1.04, .45, .17], [.735, -.8, .22, .46]]) { const q = add(new THREE.BoxGeometry(1.15, h, d), m, g); q.position.set(0, y, z); }
    const P = [], cs = ['#ff5a8a', '#ffd23f', '#35c9a5', '#ff8a2a'].map(C), pom = G(q => { for (let i = 0; i < 17; i++) { const x = -.5 + i / 16, y = 1.305 - Math.abs(Math.sin(i * Math.PI / 2)) * .022; q.lathe(x, -1.045, [[0, y - .02], [.02, y], [0, y + .02]], 7, cs[i % 4]); } for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const z = -.9 + i * .072; q.lathe(s * .558, z, [[0, 1.285], [.017, 1.302], [0, 1.319]], 6, cs[i % 4]); } }); add(pom, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, emissive: '#fff', emissiveIntensity: .05 }), g); }

  // a rope of coloured bulbs round the roof carrier, chasing each other, and their colour on the road
  const bulbs = ['#ff2f7a', '#22e08a', '#ffb21e'].map(c => new THREE.MeshBasicMaterial({ color: c })), base = bulbs.map(m => m.color.clone()); let wash;
  { const g = grp(roof), path = []; const L = [[-.49, .46], [.49, .46], [.49, -.46], [-.49, -.46]]; for (let i = 0; i < 4; i++) { const a = L[i], b = L[(i + 1) % 4]; for (let k = 0; k < 12; k++) path.push([a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12]); } bulbs.forEach((m, j) => add(G(q => path.forEach(([x, z], i) => { if (i % 3 === j) q.lathe(x, z, [[0, .038], [.019, .056], [0, .076]], 7, K.W); })), m, g)); all.lights.push(g);
    const w = grp(hero.group); wash = add(new THREE.PlaneGeometry(6.6, 8.6).rotateX(-Math.PI / 2).translate(0, .075, 0), new THREE.MeshBasicMaterial({ map: canvas(128, 128, c => { const g = c.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#888'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }), w); all.lights.push(w); }

  // red mudflaps with the promise every lorry makes
  { const g = grp(hero.body); all.brakes.push(g); ['POWER', 'BRAKE'].forEach((t, i) => { const m = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide, map: canvas(128, 112, (c, w, h) => { c.fillStyle = '#b3101c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#fff4d8'; c.font = '700 44px Khand,sans-serif'; c.textAlign = 'center'; c.fillText(t, w / 2, 72); }) }), q = add(new THREE.PlaneGeometry(.27, .22).rotateY(Math.PI), m, g, true); q.position.set(i ? -.58 : .58, .26, -1.56); q.rotation.x = .07; }); }

  // twin tailpipes, and a scoop that goes wherever the bonnet goes
  { const g = grp(hero.body); all.engine.push(g); for (const x of [.24, .36]) { const t = add(new THREE.CylinderGeometry(.036, .032, .34, 14, 1, true), chrome, g, true); t.rotation.x = Math.PI / 2; t.position.set(x, .31, -1.98); const d = add(new THREE.CircleGeometry(.031, 14).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#080808' }), g); d.position.set(x, .31, -2.13); }
    const s = grp(hero.parts.Bonnet.o); all.engine.push(s); add(G(q => { bx(q, 0, .045, .46, .17, .035, .17, C('#f0ab08')); bx(q, 0, .047, .632, .145, .022, .004, C('#0a0a0a')); }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .1 }), s, true); }

  const on = {}; return { on, wear(id, b) { on[id] = b; for (const g of all[id]) g.visible = b; },
    tick(t, night, lost) { if (!on.lights) return; const k = Math.floor(t * 3.2) % 3; bulbs.forEach((m, i) => m.color.copy(base[i]).multiplyScalar(i === k ? 1.1 + night * 1.9 : .35 + night * .35)); wash.visible = !lost && night > .05; wash.material.color.copy(base[k]); wash.material.opacity = night * .2; } };
}
