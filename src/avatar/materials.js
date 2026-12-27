import * as THREE from 'three';
import { LIGHT } from './cinema';

// Cel shading: one clean shadow edge, a soft lift where the light lands, a rim
// of light around the outline, and an optional sharp shine for leather and hair.
const vertex = `
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vY;
void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vY=position.y; vec4 m=modelViewMatrix*vec4(position,1.); vP=m.xyz; gl_Position=projectionMatrix*m; }`;
const fragment = `
uniform vec3 color; uniform vec3 shade; uniform sampler2D map; uniform float useMap; uniform float gloss; uniform float glossAt; uniform float rim; uniform float clipAt; uniform vec3 tip; uniform vec2 tipRange; uniform float neckAt;
uniform float film; uniform sampler2D env; uniform sampler2D envSoft; uniform vec3 key; uniform float fill; uniform vec3 rimL; uniform vec3 rimR;
vec2 round2(vec3 d){ return vec2(atan(d.x,d.z)*.1591549+.5,acos(clamp(d.y,-1.,1.))*.3183099); }
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vY;
void main(){
  if(vY>clipAt) discard;
  vec3 n=normalize(vN); vec3 base=color;
  if(useMap>.5) base*=texture2D(map,vUv).rgb;
  if(tipRange.x!=tipRange.y) base=mix(base,tip,smoothstep(tipRange.x,tipRange.y,vY));
  if(!gl_FrontFacing){ n=-n; base*=.42; }
  vec3 L=normalize(vec3(-.42,.62,.72)); vec3 E=normalize(-vP);
  float l=dot(n,L);
  float lit=smoothstep(.02,.16,l);
  if(neckAt>0.) lit*=1.-smoothstep(neckAt-.035,neckAt+.005,vY);
  vec3 c=mix(base*shade,base,lit);
  // On set the shadows are filled by the light map, which gives them direction and depth.
  if(film>.5){ vec3 amb=texture2D(envSoft,round2(n)).rgb*fill; c=mix(base*shade*clamp(amb,.5,1.12),base*key,lit); }
  c+=base*.10*smoothstep(.62,.92,l);
  float edge=pow(1.-max(dot(n,E),0.),3.2);
  c+=rim*edge*smoothstep(-.3,.6,n.y+n.x*.35)*(vec3(.16)+base*.5);
  float calm=film>.5?1.-.78*smoothstep(.45,.95,dot(base,vec3(.299,.587,.114))):1.; // white leather keeps its seams under strong light
  if(gloss>0.){ float h=dot(n,normalize(L+E)); c+=calm*gloss*(smoothstep(glossAt,glossAt+.03,h)*.55+smoothstep(glossAt-.12,glossAt+.1,h)*.18)*(vec3(.35)+base*.65); }
  if(film>.5){
    float f=pow(1.-max(dot(n,E),0.),2.6), k=.25+rim; vec3 lift=vec3(.22)+base*.5;
    c+=(rimL*smoothstep(.15,.95,-n.x)+rimR*smoothstep(.15,.95,n.x))*f*k*lift*(.35+.65*calm);
    if(gloss>0.){ vec3 R=reflect(-E,n); float s=.06+.94*pow(1.-max(dot(n,E),0.),4.); c+=calm*max(texture2D(env,round2(R)).rgb-.45,0.)*gloss*(.05+.40*s)*(vec3(.35)+base*.5); }
  }
  gl_FragColor=vec4(c,1.);
}`;

const C = hex => { const c = new THREE.Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); return c; };
export function toon({ color = '#ffffff', shade = '#a9a3b8', map = null, gloss = 0, glossAt = 0.93, rim = 0.5, side = THREE.FrontSide, clipAt = 99, tip = null, tipRange = [0, 0], neckAt = 0 }) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, side,
    uniforms: {
      color: { value: C(color) }, shade: { value: C(shade) }, map: { value: map }, useMap: { value: map ? 1 : 0 }, gloss: { value: gloss }, glossAt: { value: glossAt },
      rim: { value: rim }, clipAt: { value: clipAt }, tip: { value: C(tip || color) }, tipRange: { value: new THREE.Vector2(...tipRange) }, neckAt: { value: neckAt }, ...LIGHT,
    },
  });
}

export function outline(color = '#15110f', width = 0.0021, clipAt = 99) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { color: { value: C(color) }, width: { value: width }, clipAt: { value: clipAt } },
    vertexShader: 'uniform float width; varying float vY; void main(){ vY=position.y; vec4 m=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); m.xyz+=n*width*clamp(-m.z*.24,.45,1.7); gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform vec3 color; uniform float clipAt; varying float vY; void main(){ if(vY>clipAt) discard; gl_FragColor=vec4(color,1.); }',
  });
}

export const darken = (hex, k) => `#${[1, 3, 5].map(i => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
