// Soft light. (1) A small glow pass: the bright parts are shrunk to a quarter, blurred on the way down and up again, and added as the picture is finished.
// (2) Painted halos: one draw for every lamp near the camera, on every graphics setting. Phones use only these.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Glow extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.strength = .5; this.threshold = 1; this.cap = 2.4; this.spread = .8;
    this.rt = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    const M = (fs, u, add) => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...u }, vertexShader: VS, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 px;' + fs, depthTest: false, depthWrite: false, toneMapped: false, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    // brightness is judged by the strongest colour, so a red tail lamp counts as much as a white window; the cap keeps a lit wall from burning out
    this.first = M('uniform float th,cap;vec4 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.));float b=max(c.r,max(c.g,c.b)),k=smoothstep(th*.8,th*1.7,b);c*=k*min(1.,cap/max(b,1e-3));return vec4(c,1.)/(1.+b*.25);}void main(){vec4 a=s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.));gl_FragColor=vec4(a.rgb/a.a,1.);}', { th: { value: 1 }, cap: { value: 2 } });
    this.down = M('void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+vec2(-1.,-1.)*px).rgb+texture2D(t,vUv+vec2(1.,-1.)*px).rgb+texture2D(t,vUv+vec2(-1.,1.)*px).rgb+texture2D(t,vUv+px).rgb;gl_FragColor=vec4(c*.125,1.);}');
    this.up = M('uniform float k;void main(){vec3 c=(texture2D(t,vUv+vec2(-1.,1.)*px).rgb+texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(1.,-1.)*px).rgb)*2.+texture2D(t,vUv+vec2(2.,0.)*px).rgb+texture2D(t,vUv-vec2(2.,0.)*px).rgb+texture2D(t,vUv+vec2(0.,2.)*px).rgb+texture2D(t,vUv-vec2(0.,2.)*px).rgb;gl_FragColor=vec4(c*k/12.,1.);}', { k: { value: 1 } }, true);
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) { this.w = w; this.h = h; this.rt.forEach((r, i) => r.setSize(Math.max(2, Math.round(w / (4 << i))), Math.max(2, Math.round(h / (4 << i))))); }
  dispose() { for (const r of this.rt) r.dispose(); }
  render(renderer, _, read) {
    const auto = renderer.autoClear, go = (m, src, x, y, to) => { m.uniforms.t.value = src; m.uniforms.px.value.set(x, y); this.quad.material = m; renderer.setRenderTarget(to); this.quad.render(renderer); }, R = this.rt; renderer.autoClear = false;
    this.first.uniforms.th.value = this.threshold; this.first.uniforms.cap.value = this.cap; go(this.first, read.texture, 1 / this.w, 1 / this.h, R[0]);
    for (let i = 1; i < 4; i++) go(this.down, R[i - 1].texture, 1 / R[i - 1].width, 1 / R[i - 1].height, R[i]);
    this.up.uniforms.k.value = this.spread; for (let i = 3; i > 0; i--) go(this.up, R[i].texture, .5 / R[i].width, .5 / R[i].height, R[i - 1]);
    renderer.autoClear = auto;
  }
}
export class Finish extends OutputPass { // the usual last step, with the glow added in the same go
  constructor(glow) { super(); this.glow = glow; this.none = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true; Object.assign(this.uniforms, { tGlow: { value: this.none }, kGlow: { value: 0 } }); this.material.fragmentShader = this.material.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;uniform sampler2D tGlow;uniform float kGlow;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv );gl_FragColor.rgb+=texture2D(tGlow,vUv).rgb*kGlow;'); }
  render(...a) { const g = this.glow; this.uniforms.tGlow.value = g.enabled ? g.rt[0].texture : this.none; this.uniforms.kGlow.value = g.enabled ? g.strength : 0; super.render(...a); }
}

const CAP = 420, RED = [1, .1, .04], WARM = [1, .82, .52], SIG = [[1, .13, .06], [1, .6, .1], [.16, 1, .42]];
// tall lit buildings: a faint air of light around them, hidden by the building itself. x, height, z, across, colour, strength
const AURA = [[715, 38, -155, 120, [1, .66, .34], .2], [603, 44, -237, 95, [1, .72, .4], .14], [172, 52, 1010, 80, [1, .74, .42], .15], [198, 30, 818, 90, [1, .7, .3], .11], [-72, 24, 712, 62, [1, .8, .45], .16], [44, 18, -484, 54, [1, .7, .42], .14], [-289, 34, -43, 190, [.8, .9, 1], .12]];
export function makeHalos(scene, hero) {
  const pos = new Float32Array(CAP * 3), col = new Float32Array(CAP * 3), size = new Float32Array(CAP), g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['color', col, 3], ['size', size, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const u = { px: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float size;attribute vec3 color;varying vec3 c;uniform float px;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(-p.z,.1),s=size*px/d;c=color*min(1.,s/3.);if(size<20.)p.xyz*=1.-min(.5,d*.12)/d;gl_Position=projectionMatrix*p;gl_PointSize=clamp(s,3.,900.);}`, fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float f=1.-r;gl_FragColor=vec4(c*(f*f*.55+f*f*f*f*f*f*.9),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts); let n = 0; const v = new THREE.Vector3(), eye = new THREE.Vector3();
  const add = (x, y, z, s, c, k) => { if (n >= CAP || k < .01) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; col[n * 3] = c[0] * k; col[n * 3 + 1] = c[1] * k; col[n * 3 + 2] = c[2] * k; size[n++] = s; };
  // the taxi's own beams: two soft cones, seen best when you look along them
  const bg = new THREE.CylinderGeometry(.09, 1.15, 9, 20, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2), bm = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float e;varying vec3 N,V;void main(){e=position.z/9.;vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float e;varying vec3 N,V;uniform float k;void main(){float f=abs(dot(normalize(N),normalize(V)));gl_FragColor=vec4(vec3(1.,.84,.56)*k*f*f*pow(1.-e,1.6)*smoothstep(0.,.03,e),1.);}' });
  const beams = [1, -1].map(s => { const b = new THREE.Mesh(bg, bm); b.position.set(s * .53, .665, 1.99); b.rotation.x = .045; b.renderOrder = 3; hero.group.add(b); return b; });
  return { pts, beams, hide: [pts], count: () => n,
    update({ cam, P, traffic, sig, signal, time, night, still = false, h }) {
      n = 0; eye.setFromMatrixPosition(cam.matrixWorld); u.px.value = h * cam.projectionMatrix.elements[5] / 2; const on = THREE.MathUtils.smoothstep(night, .08, .45);
      for (const [x, y, z, s, c, k] of AURA) { const d = Math.hypot(x - eye.x, z - eye.z); add(x, y, z, s, c, k * night * THREE.MathUtils.smoothstep(d, 40, 140) * THREE.MathUtils.smoothstep(1500, 500, d)); }
      if (hero.group.visible) { hero.group.updateWorldMatrix(true, false); const M = hero.group.matrixWorld, fx = Math.sin(P.a), fz = Math.cos(P.a), back = (P.x - eye.x) * fx + (P.z - eye.z) * fz > 0, L = (x, y, z, s, c, k) => { v.set(x, y, z).applyMatrix4(M); add(v.x, v.y, v.z, s, c, k); };
        if (back) for (const s of [-1, 1]) { L(s * .6, .68, -1.98, P.br ? 1.7 : 1.05, RED, P.br ? .75 + on * .25 : on * .42); } else hero.headM.forEach((q, i) => { if (!q.userData.off) L((i ? -1 : 1) * .53, .665, 2, 1.9, WARM, on * .8); });
        const roof = hero.parts['Roof sign']; if (!roof || roof.st !== 2) L(0, 1.5, -.28, 1.5, [1, .8, .38], on * .34); }
      hero.headM.forEach((q, i) => { beams[i].visible = on > .02 && !q.userData.off; }); bm.uniforms.k.value = on * .17;
      if (!still) for (const c of traffic.fleet) { if (!c.on || c.cut || c.k === 'cart' || c.pd > 170) continue; const dx = c.X - eye.x, dz = c.Z - eye.z, a = c.a + (c.oa || 0), fx = Math.sin(a), fz = Math.cos(a), away = dx * fx + dz * fz > 0, o = (away ? -1 : 1) * (c.len / 2 + .03), k = c.brk && away ? .3 + on * .4 : away ? on * .32 : on * .42; if (k < .01) continue; const y = (c.y || 0) + (c.big ? .95 : c.two ? .82 : .74), w = c.two ? 0 : c.w * .37, f = k * THREE.MathUtils.smoothstep(170, 120, c.pd); for (const s of w ? [-1, 1] : [0]) add(c.X + fx * o + fz * s * w, y, c.Z + fz * o - fx * s * w, (away ? (c.brk ? 1.2 : .85) : 1.3) * (c.two ? .6 : 1), away ? RED : WARM, f); }
      for (const s of sig) { const dx = eye.x - s.x, dz = eye.z - s.z; if (dx * dx + dz * dz > 25600 || dx * Math.sin(s.a) + dz * Math.cos(s.a) < 0) continue; const st = signal(s.g, time); add(s.x + Math.sin(s.a) * .2, 4.06 - st * .36, s.z + Math.cos(s.a) * .2, 1.5, SIG[st], .3 + night * .35); }
      g.setDrawRange(0, n); for (const k of ['position', 'color', 'size']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } pts.visible = n > 0;
    } };
}
