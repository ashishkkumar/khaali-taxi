// Shared material patch: grime, lit windows, lamp warmth and wet ground.
import * as THREE from 'three';



import { MIRROR } from './shine.js';

// Rain is switched off everywhere. Its code stays, so one evening could still be a monsoon special.
export const MONSOON = false;
// wet: how much the ground shines (a faint gloss after dark, all of it in rain). rain: whether water is falling
export const U = { night: { value: 0 }, wet: { value: 0 }, rain: { value: 0 }, time: { value: 0 }, flood: { value: 1 } }; // flood: the lights on the front of CSMT
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
// Shared shader patch: world-space grime, per-window lights, street-lamp warmth on lower walls, wet sheen on ground
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uNight = U.night; s.uniforms.uWet = U.wet; s.uniforms.uTime = U.time; if (o.ground) Object.assign(s.uniforms, MIRROR); if (o.csmt) s.uniforms.uFlood = U.flood;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uNight,uWet,uTime;\n' + (o.ground ? 'uniform sampler2D uRef;uniform mat4 uRefM;uniform float uRefK;\n' : '') + (o.csmt ? 'uniform float uFlood;\n' : '') + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.ground ? 'float gn=vn(vWP.xz*.09)*.6+vn(vWP.xz*.6)*.4,pud=' + (o.flood ? '.8' : 'smoothstep(.45,.75,vn(vWP.xz*.23)*.7+vn(vWP.xz*1.1)*.3)') + '*mix(.5,1.,smoothstep(.4,1.,uWet)),shn=mix(min(uWet*(.55+1.5*pud),1.),uWet,uWet);diffuseColor.rgb*=mix(.72,1.12,gn)*(1.-.45*shn);' : 'float gn=vn(vec2(vWP.x+vWP.z,vWP.y*.35)*.22);diffuseColor.rgb*=mix(.8,1.06,gn)*mix(.74,1.,smoothstep(0.,5.,vWP.y));'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.ground ? 'roughnessFactor=mix(roughnessFactor,mix(.34,.06,pud),shn);' : ''))
      .replace('#include <emissivemap_fragment>', o.win ? `vec4 eM=texture2D(emissiveMap,vEmissiveMapUv);vec2 cell=floor(vEmissiveMapUv*vec2(${o.win}));float hw=h21(cell+.5);float on=step(${o.lit || '.46'},hw);totalEmissiveRadiance=eM.rgb*on*mix(.35,1.,fract(hw*17.))*uNight*${o.pow || '1.05'};totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.3)*exp(-vWP.y*.16)*uNight*.17;`
        : o.sign ? `vec3 sg=texture2D(emissiveMap,vEmissiveMapUv).rgb;totalEmissiveRadiance=sg*(.1+uNight*1.35)*(1.+2.5*smoothstep(.95,1.,min(sg.r,min(sg.g,sg.b))))${o.chase ? '*(.45+.75*step(.5,fract(floor((vWP.x-vWP.z+vWP.y)*1.5)*.3334-uTime*1.6)))' : ''};`
        : o.deco ? 'float hw=smoothstep(.34,.56,vn(vec2(vWP.x+vWP.z*.7,vWP.y*.8)*.19+7.));totalEmissiveRadiance=texture2D(emissiveMap,vEmissiveMapUv).rgb*mix(.22,1.,hw)*uNight*1.05;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.3)*exp(-vWP.y*.16)*uNight*.15;'
        : o.lamp ? 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*uNight*' + o.lamp + ';' + (o.ground ? `if(uRefK>0.){vec4 rc=uRefM*vec4(vWP,1.);vec2 ru=rc.xy/rc.w;float vd=length(vViewPosition),rp=(vn(vWP.xz*7.+vec2(0.,uWet))-.5)*.02*(1.3-pud);ru.x+=rp;float bl=mix(.05,.008,pud);vec3 rr=vec3(0.);for(int i=0;i<6;i++){float f=(float(i)-1.)*.4;rr+=min(texture2D(uRef,ru+vec2(rp*.5*f,-bl*f)).rgb,vec3(3.));}rr/=6.;vec3 nv=normalize(vViewPosition);float fz=.05+.95*pow(1.-clamp(dot(normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),nv),0.,1.),4.);totalEmissiveRadiance+=rr*uRefK*fz*mix(.42,1.15,pud);}` : '') : '#include <emissivemap_fragment>');
    if (o.csmt) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `{float bx=step(680.,vWP.x)*step(vWP.x,776.)*step(-222.,vWP.z)*step(vWP.z,-88.);if(bx>0.){vec3 fn=normalize(cross(dFdx(vWP),dFdy(vWP)));float side=clamp(.55-fn.x*.6,.12,1.),up=.42+.58*exp(-mod(vWP.y,28.)*.05)+.35*smoothstep(27.,40.,vWP.y),rib=.72+.28*sin(vWP.z*.72)*sin(vWP.z*.72);totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.60,.27),vec3(1.,.80,.50),smoothstep(24.,46.,vWP.y))*side*up*rib*uNight*clamp(uFlood*2.2-vWP.y*.015,0.,1.)*.95;}
vec4 fb=vWP.x>554.&&vWP.x<652.&&vWP.z>-290.&&vWP.z<-184.?vec4(1.,.72,.38,60.):vWP.x>150.&&vWP.x<194.&&vWP.z>942.&&vWP.z<1092.?vec4(1.,.72,.40,70.):vWP.x>158.&&vWP.x<238.&&vWP.z>735.&&vWP.z<901.?vec4(1.,.70,.22,46.):vWP.x>-107.&&vWP.x<-36.&&vWP.z>676.&&vWP.z<744.?vec4(1.,.83,.46,36.):vWP.x>10.&&vWP.x<78.&&vWP.z>-512.&&vWP.z<-456.?vec4(1.,.70,.42,28.):vWP.x>-392.&&vWP.x<-186.&&vWP.z>-160.&&vWP.z<74.?vec4(.86,.93,1.,40.):vec4(0.);
if(fb.w>0.){vec3 fn=normalize(cross(dFdx(vWP),dFdy(vWP)));float up=.42+.5*exp(-mod(vWP.y,22.)*.07)+.35*smoothstep(fb.w*.35,fb.w,vWP.y);totalEmissiveRadiance+=diffuseColor.rgb*mix(fb.rgb,vec3(1.,.86,.6),smoothstep(fb.w*.6,fb.w*1.1,vWP.y))*mix(1.,.3,clamp(fn.y*1.5,0.,1.))*up*uNight*.85;}}\n#include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => 'patch' + JSON.stringify(o); // otherwise materials with different options share whichever shader compiled first
  return m;
}
