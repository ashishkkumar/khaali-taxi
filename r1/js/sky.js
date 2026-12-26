// Sky, sun, haze and weather over one Mumbai evening. t: 0 golden hour, .4 sunset, .7 blue hour, 1 late night.
// EVE is the evening's timetable: [part of the evening, t, how far west the sun has gone]. Each mood lingers, then drifts into the next.
export const EVE = [[0, 0, .9], [.2, .1, .96], [.28, .3, 1], [.46, .46, 1], [.54, .62, 1], [.74, .75, 1], [.83, 1, 1], [1, 1, 1]], LONG = 1800; // seconds from golden hour to the last of the night
export const evening = c => { let i = 0; while (i < EVE.length - 2 && c > EVE[i + 1][0]) i++; const p = EVE[i], q = EVE[i + 1], k = Math.min(1, Math.max(0, (c - p[0]) / (q[0] - p[0]))); return [p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; }, clockAt = t => { for (let c = 0; c < 1; c += .005) if (evening(c)[0] >= t) return c; return .84; };
const GLOSS = .34; // the night shine on a dry road
import * as THREE from 'three';
import { U } from './patch.js';
const K = [ // t, zenith, horizon, sunward glow, sun colour, sun power, sun height, hemi sky, hemi ground, hemi power, exposure
  [0, '#5a8cba', '#f6c98a', '#ffac48', '#ffc47c', 3.7, 13, '#bcd0e0', '#c0a888', 1.5, .86], [.28, '#4f6f95', '#eab07a', '#ff8a3c', '#ffa85c', 3.2, 6.5, '#aebfd6', '#b8957a', 1.45, .92],
  [.48, '#3a4d78', '#d98560', '#ff6a34', '#ff7a3c', 1.3, 1.2, '#8c93b8', '#8a7068', 1.4, 1.0], [.6, '#1d4a86', '#8b8a9e', '#e08256', '#8fa6d0', .4, 20, '#6590c0', '#565a68', 1.25, 1.08], [.75, '#0b3570', '#35699a', '#5f7590', '#7fa4d8', .32, 28, '#4478b0', '#34465c', 1.05, 1.12], [1, '#070b18', '#2a2630', '#40303a', '#8fa3d8', .22, 38, '#3b4668', '#2b2320', .5, 1.12]];
const a = new THREE.Color(), b = new THREE.Color(), mix = (x, y, k) => a.set(x).lerp(b.set(y), k).clone();
// Evening air: thin haze that turns gold towards the sun. It lives in the fog step that every material already has, so it needs no pass of its own.
// Plain arrays, because three copies vectors for each material but hands arrays on as they are: setting these once sets them everywhere.
const AIR = { sun: new Float32Array(4), glow: new Float32Array(4) }, HAZE = [[0, .75], [.28, 1], [.48, 1], [.62, .55], [.78, .42], [1, .4]];
{ const C = THREE.ShaderChunk; for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'points', 'sprite', 'toon', 'matcap', 'dashed']) if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, { airSun: { value: AIR.sun }, airGlow: { value: AIR.glow } });
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAir;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\nvAir=mvPosition.xyz*mat3(viewMatrix);\n#endif'; // back to world directions
  C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vAir;uniform vec4 airSun,airGlow;uniform float fogDensity;\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
{float ad=length(vAir),ay=vAir.y/max(ad,.01),as=max(dot(vAir.xz,airSun.xz)/max(length(vAir.xz),.01),0.);as*=as;float far=1.-exp(-fogDensity*fogDensity*ad*ad),hz=1.-exp(-max(ad-25.,0.)*airGlow.w*(.55+as*as*1.6)*exp(-max(ay,0.)*3.));
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,airGlow.rgb,as*airSun.w),1.-(1.-far)*(1.-hz));}
#endif`; }
export function makeSky(scene, renderer) {
  const u = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glo: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, night: U.night, rain: U.rain, time: U.time, disc: { value: 1 }, air: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,glo,sun;uniform float night,rain,time,disc,air;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),c=max(dot(v,normalize(sun)),0.);vec3 k=mix(hor,zen,pow(smoothstep(0.,.62,y),.62));float az=max(dot(normalize(v.xz+1e-4),normalize(sun.xz)),0.);k=mix(k,glo,pow(az,3.)*exp(-y*6.)*.75);
vec2 q=v.xz/(y+.16);float cl=fbm(q*vec2(.55,1.25)+time*.004),cs=smoothstep(.5-.3*rain,.82-.2*rain,cl)*smoothstep(.02,.2,y);vec3 cc=mix(mix(hor,vec3(1.),.25),glo*1.15,pow(c,2.)*.8);cc=mix(cc,zen*.55+hor*.25,smoothstep(.55,.95,cl)*.7);k=mix(k,cc,cs*(.72-.35*night));
k+=glo*(pow(c,90.)*.5+pow(c,14.)*.16+pow(c,5.)*.13*air)*(1.-rain)*(1.-night);k=mix(k,mix(hor,glo,pow(az,3.)*.8),air*.35*exp(-y*14.));k+=vec3(1.,.86,.62)*smoothstep(.99965,.9999,c)*9.*disc;
vec2 st=floor(v.xz/(y+.3)*190.);k+=step(.9993,h(st))*night*(1.-cs)*(1.-rain)*smoothstep(.1,.4,y)*.55;k=mix(k,vec3(.075,.068,.075),rain*.55*night);gl_FragColor=vec4(k,1.);}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const envS = new THREE.Scene(), ed = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), mat); envS.add(ed); const pm = new THREE.PMREMGenerator(renderer); let rt = null, last = -9, lastR = -9, lastA = -9;
  const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 1, far: 520 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(hemi); scene.fog = new THREE.FogExp2('#ccc', .0003);
  return {
    sun, set(t, rain, focus, az = 1) {
      t = Math.min(1, Math.max(0, t)); const hx = .9 - 1.8 * az, hz = .43 + .55 * Math.sin(Math.PI * az), hl = Math.hypot(hx, hz), ax = hx / hl, bz = hz / hl; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const p = K[i], q = K[i + 1], k = (t - p[0]) / (q[0] - p[0]), L = j => p[j] + (q[j] - p[j]) * k; u.zen.value.copy(mix(p[1], q[1], k)); u.hor.value.copy(mix(p[2], q[2], k)); u.glo.value.copy(mix(p[3], q[3], k));
      const real = 15 - t * 28, el = THREE.MathUtils.degToRad(t < .5 ? L(6) : Math.max(real, -20)), le = THREE.MathUtils.degToRad(Math.max(2.2, L(6))); u.sun.value.set(ax * Math.cos(el), Math.sin(el), bz * Math.cos(el)); u.disc.value = t < .52 ? 1 : 0;
      const dir = new THREE.Vector3(ax * Math.cos(le), Math.sin(le), bz * Math.cos(le)); sun.color.copy(mix(p[4], q[4], k)); sun.intensity = L(5) * (1 - rain * .5); sun.position.copy(focus).addScaledVector(dir, 260); sun.target.position.copy(focus); hemi.color.copy(mix(p[7], q[7], k)); hemi.groundColor.copy(mix(p[8], q[8], k)); hemi.intensity = L(9);
      U.night.value = THREE.MathUtils.smoothstep(t, .36, .78); U.rain.value = rain; U.wet.value = Math.max(rain, GLOSS * THREE.MathUtils.smoothstep(t, .45, .8)); scene.fog.color.copy(u.hor.value).lerp(u.zen.value, .12).lerp(a.set('#15141a'), rain * .5 * U.night.value); { let j = 0; while (j < HAZE.length - 2 && t > HAZE[j + 1][0]) j++; const A = HAZE[j], B = HAZE[j + 1], w = A[1] + (B[1] - A[1]) * (t - A[0]) / (B[0] - A[0]), g = u.glo.value; u.air.value = w; AIR.sun.set([ax, 0, bz, .8 * (1 - U.night.value * .6)]); AIR.glow.set([g.r, g.g, g.b, .00085 * w]); } scene.fog.density = .00030 + U.night.value * .00014 + rain * .0011; renderer.toneMappingExposure = L(10);
      if (Math.abs(t - last) > .035 || Math.abs(rain - lastR) > .2 || Math.abs(az - lastA) > .12) { const o = rt; const dv = u.disc.value; u.disc.value = 0; rt = pm.fromScene(envS, 0, .1, 100); u.disc.value = dv; scene.environment = rt.texture; if (o) o.dispose(); last = t; lastR = rain; lastA = az; } scene.environmentIntensity = .55 + .2 * U.night.value;
    }
  };
}
