// Simpler copies of a model for when it is far away or only seen as a smear on a wet road.
// Vertices that share a small cell, face the same way and look the same are welded; triangles that collapse are dropped.
import * as THREE from 'three';
export function simplify(geo, cell, keep = []) {
  const A = geo.attributes, P = A.position, N = A.normal, C = A.color, n = P.count, map = new Int32Array(n), rep = [], seen = new Map(), q = v => Math.round(v / cell);
  for (let i = 0; i < n; i++) { let k = q(P.getX(i)) + ',' + q(P.getY(i)) + ',' + q(P.getZ(i)); if (N) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); k += '|' + (a > b && a > c ? (x > 0 ? 0 : 1) : b > c ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5); } if (C) k += '|' + Math.round(C.getX(i) * 6) + Math.round(C.getY(i) * 6) + Math.round(C.getZ(i) * 6); for (const [name, comps, step] of keep) for (const c of comps) k += '|' + Math.round(A[name].array[i * A[name].itemSize + c] / step); let r = seen.get(k); if (r === undefined) { seen.set(k, r = rep.length); rep.push(i); } map[i] = r; }
  const I = geo.index ? geo.index.array : null, m = I ? I.length : n, out = [], tri = new Set(); for (let t = 0; t < m; t += 3) { const a = map[I ? I[t] : t], b = map[I ? I[t + 1] : t + 1], c = map[I ? I[t + 2] : t + 2]; if (a === b || b === c || a === c) continue; const s = [a, b, c].sort((x, y) => x - y).join(); if (tri.has(s)) continue; tri.add(s); out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k in A) { const s = A[k]; if (s.isInstancedBufferAttribute) continue; const w = s.itemSize, d = new s.array.constructor(rep.length * w); rep.forEach((i, j) => { for (let c = 0; c < w; c++) d[j * w + c] = s.array[i * w + c]; }); g.setAttribute(k, new THREE.BufferAttribute(d, w, s.normalized)); } g.setIndex(out); return g;
}
export const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
// layers. 0: drawn everywhere. SEEN: only by the main camera. WET: only in wet-road reflections. SHADE: only as a shadow caster.
export const SEEN = 1, WET = 2, SHADE = 3;
// (dist: the simple one again, too far off to need a shadow or a reflection)
// one model, three meshes: full detail close by, the simple one further off, and the simple one standing in for close ones in reflections and shadows
const shrink = (g, k) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * k, p.getY(i) - n.getY(i) * k, p.getZ(i) - n.getZ(i) * k); }; // stand-ins sit just inside the real body, so their shadow never speckles it
export function trio(scene, parts, cap, low, extra, inset = 0) {
  const make = (lod, layers, cast) => { const at = extra ? extra() : null, ms = parts.map(([g, m, sh, dep], i) => { const ge = lod ? low[i].clone() : g; if (inset && layers.length > 1) shrink(ge, inset); if (at) for (const k in at) ge.setAttribute(k, at[k]); const q = new THREE.InstancedMesh(ge, m, cap); q.castShadow = cast && !!sh; q.receiveShadow = !!sh; if (dep) q.customDepthMaterial = dep; q.frustumCulled = false; q.count = 0; q.visible = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.layers.set(layers[0]); for (const l of layers) q.layers.enable(l); scene.add(q); return q; }); return { ms, at, n: 0, tris: ms.reduce((a, m) => a + tris(m.geometry), 0) }; };
  return { near: make(0, [SEEN], false), far: make(1, [0], true), dist: make(1, [SEEN], false), proxy: make(1, [WET, SHADE], true) };
}
export const flush = g => { for (const m of g.ms) { m.visible = g.n > 0; m.count = g.n; if (!g.n) continue; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } if (g.n && g.at) for (const k in g.at) g.at[k].needsUpdate = true; };
