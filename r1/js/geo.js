// Small geometry builder: everything static is accumulated here and merged per material and map cell.
import * as THREE from 'three';
export class GB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  // quad a,b,c,d counter-clockwise seen from the normal side
  quad(a, b, c, d, n, uv, col, col2 = col) { const k = this.p.length / 3; [a, b, c, d].forEach((q, j) => this.v(...q, ...n, uv[j * 2], uv[j * 2 + 1], j > 1 ? col2 : col)); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  wall(x0, z0, x1, z1, y0, y1, u0, u1, v0, v1, col, col2) { const l = Math.hypot(x1 - x0, z1 - z0) || 1, n = [(z0 - z1) / -l * -1, 0, (x1 - x0) / l * -1 * -1]; /* outward = right of travel */ const nx = -(z1 - z0) / l, nz = (x1 - x0) / l; this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [nx, 0, nz], [u0, v0, u1, v0, u1, v1, u0, v1], col, col2); }
  // oriented box: centre, half sizes along (dx,dz), up, across
  box(x, y, z, hl, hh, hw, dx, dz, col, s = .25, bottom = true) {
    const rx = -dz, rz = dx, P = (a, b, c) => [x + dx * a * hl + rx * c * hw, y + b * hh, z + dz * a * hl + rz * c * hw];
    const F = (a, b, c, d, n, w, h) => this.quad(P(...a), P(...b), P(...c), P(...d), n, [0, 0, w * s, 0, w * s, h * s, 0, h * s], col);
    F([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [rx, 0, rz], hl * 2, hh * 2); F([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [-rx, 0, -rz], hl * 2, hh * 2);
    F([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], [dx, 0, dz], hw * 2, hh * 2); F([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-dx, 0, -dz], hw * 2, hh * 2);
    F([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [0, 1, 0], hl * 2, hw * 2); if (bottom) F([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, -1, 0], hl * 2, hw * 2);
  }
  // surface of revolution / prism. prof = [[r,y],...] bottom to top
  lathe(x, z, prof, seg, col, a0 = 0, a1 = Math.PI * 2, us = .25) {
    for (let k = 0; k < prof.length - 1; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], dl = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / dl, nr = (y1 - y0) / dl, b = this.p.length / 3; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a); this.v(x + c * r0, y0, z + s * r0, c * nr, ny, s * nr, a * r0 * us, y0 * us, col); this.v(x + c * r1, y1, z + s * r1, c * nr, ny, s * nr, a * r0 * us, y1 * us, col); } for (let j = 0; j < seg; j++) { const q = b + j * 2; this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
  }
  poly(rings, y, col, s = 1, up = true) {           // rings of [x,z]; world-space UVs
    const V = rings.map(r => r.map(q => new THREE.Vector2(q[0], q[1]))), T = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)), k = this.p.length / 3;
    const A = V.flat(); for (const q of A) this.v(q.x, typeof y === 'function' ? y(q.x, q.y) : y, q.y, 0, up ? 1 : -1, 0, q.x * s, q.y * s, col);
    for (const t of T) { const [a, b, c] = t.map(j => A[j]), cr = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); (cr < 0) === up ? this.i.push(k + t[0], k + t[1], k + t[2]) : this.i.push(k + t[0], k + t[2], k + t[1]); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
export const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ring = f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i] / 10, f[i + 1] / 10]); return r; };
// Orient so that the right-hand side of travel (-dz,dx) points outward
export const outward = r => area(r) > 0 ? r.slice().reverse() : r;
export const C = h => new THREE.Color(h);
// light falling out of a shop onto the pavement, bright at the wall and gone 3.4 m out
export const spill = (g, a, q, k = 1) => { const l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, o = 3.4, e = Math.min(.9, l * .2), P = (t, d) => [a[0] + dx * t - dz * d, .2, a[1] + dz * t + dx * d]; g.quad(P(e, .05), P(l - e, .05), P(l + .5, o), P(-.5, o), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], new THREE.Color(1 * k, .7 * k, .36 * k), new THREE.Color(0, 0, 0)); };
