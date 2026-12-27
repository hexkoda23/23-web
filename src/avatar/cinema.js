import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// The film look of the studio. Everything is drawn in high range, so lamps can be
// brighter than white, then light beams, glow and film colour are added on top.
// Layer 0 is what the floor mirrors. Layer 1 is only seen by the camera itself.

const FULL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const rgb = (hex, k = 1) => { const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r * k, c.g * k, c.b * k); };

// ---- high-range light map -------------------------------------------------
// A photo studio worked out in numbers: soft boxes up to nine times brighter than
// paper white. Leather, metal and hair reflect it, and cloth is filled by it.
const BOXES = [ // direction, size, brightness, tint
  [[-0.55, 0.55, 0.62], 0.30, 5.0, [1, 0.97, 0.92]], [[0.86, 0.18, 0.30], 0.17, 4.2, [0.94, 0.97, 1]],
  [[-0.92, 0.10, -0.30], 0.13, 7.0, [1, 0.95, 0.9]], [[0.80, 0.34, -0.50], 0.13, 7.0, [0.92, 0.96, 1]], [[0, 1, 0.05], 0.34, 3.0, [1, 1, 1]],
].map(([d, ...rest]) => { const n = Math.hypot(...d); return [d.map(v => v / n), ...rest]; });
function radiance(x, y, z) {
  const base = y < 0 ? 0.20 + 0.12 * (1 + y) : 0.32 + 0.30 * y, out = [base, base, base * 1.02];
  for (const [d, size, power, tint] of BOXES) {
    const a = Math.max(0, Math.min(1, ((x * d[0] + y * d[1] + z * d[2]) - (1 - size)) / (size * 0.35))), w = a * a * (3 - 2 * a) * power;
    if (w) for (let i = 0; i < 3; i += 1) out[i] += w * tint[i];
  }
  return out;
}
function mapOf(w, h, at) {
  const data = new Uint16Array(w * h * 4), one = THREE.DataUtils.toHalfFloat(1);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const a = ((i + 0.5) / w - 0.5) * Math.PI * 2, b = (j + 0.5) / h * Math.PI, s = Math.sin(b), c = at(Math.sin(a) * s, Math.cos(b), Math.cos(a) * s), o = (j * w + i) * 4;
    for (let k = 0; k < 3; k += 1) data[o + k] = THREE.DataUtils.toHalfFloat(c[k]); data[o + 3] = one;
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
let maps = null;
function lightMaps() {
  if (maps) return maps;
  const dirs = [];
  for (let j = 0; j < 16; j += 1) for (let i = 0; i < 32; i += 1) { const a = (i + 0.5) / 32 * Math.PI * 2, b = (j + 0.5) / 16 * Math.PI, s = Math.sin(b), d = [Math.sin(a) * s, Math.cos(b), Math.cos(a) * s]; dirs.push([...d, s, radiance(...d)]); }
  const soft = (x, y, z) => { const o = [0, 0, 0]; let sum = 0; for (const [dx, dy, dz, s, c] of dirs) { const l = x * dx + y * dy + z * dz; if (l > 0) { const w = l * s; sum += w; o[0] += c[0] * w; o[1] += c[1] * w; o[2] += c[2] * w; } } return o.map(v => v / sum); };
  maps = { sharp: mapOf(256, 128, radiance), soft: mapOf(32, 16, soft) };
  return maps;
}

// Shared by every cloth, skin and hair material. "film" is 0 for the small
// pictures and for browsers without the film look, which keeps them as they were.
export const LIGHT = { film: { value: 0 }, env: { value: null }, envSoft: { value: null }, key: { value: new THREE.Vector3(1, 1, 1) }, fill: { value: 1 }, rimL: { value: new THREE.Vector3() }, rimR: { value: new THREE.Vector3() } };

// ---- lamps, beams and dust ------------------------------------------------
const BEAMS = 3;
const CONES = `
uniform vec3 lampAt[${BEAMS}]; uniform vec3 lampTo[${BEAMS}]; uniform vec3 lampColor[${BEAMS}]; uniform float lampWide[${BEAMS}]; uniform vec4 people[2]; uniform float time;
float beam(int i, vec3 p){ vec3 d=p-lampAt[i]; float len=length(d); float c=dot(d/len,lampTo[i]); float w=lampWide[i]; float a=smoothstep(1.-w,1.-w*.12,c); return a*a*2.6/(1.+len*len*.16); }`;

const random = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

function lampRow(count, uniforms) {
  const box = new THREE.BoxGeometry(1, 1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = box.index; geo.attributes.position = box.attributes.position; geo.instanceCount = count;
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'attribute float place; varying float vPlace; varying float vH; void main(){ vPlace=place; vH=position.y+.5; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 glow; uniform float time; uniform float even; varying float vPlace; varying float vH; void main(){ float wave=.62+.38*sin(vPlace*9.+time*.45)*sin(vPlace*4.-time*.3); float ends=smoothstep(0.,.03,vH)*smoothstep(1.,.97,vH); gl_FragColor=vec4(glow*mix(wave,.94+.06*wave,even)*(.55+.45*ends),1.); }',
  }), count), at = new THREE.Object3D(), place = new Float32Array(count), r = random(23);
  // Placed by rule, not by hand: a half circle of thin lamps, taller at the sides.
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.5) / count * 2 - 1, a = u * 1.75, h = 1.35 + 1.15 * Math.abs(u) ** 1.4 + 0.22 * Math.sin(i * 2.4) + 0.08 * r();
    at.position.set(Math.sin(a) * 2.9, h / 2 + 0.02, -Math.cos(a) * 2.5 - 0.35); at.rotation.y = -a; at.scale.set(0.012, h, 0.012); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix); place[i] = u;
  }
  geo.setAttribute('place', new THREE.InstancedBufferAttribute(place, 1)); mesh.frustumCulled = false; box.dispose();
  return mesh;
}

function dustCloud(count, uniforms) {
  const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.attributes.uv = quad.attributes.uv; geo.instanceCount = count;
  const seed = new Float32Array(count * 4), r = random(77); for (let i = 0; i < seed.length; i += 1) seed[i] = r();
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `${CONES} attribute vec4 seed; varying vec2 vUv; varying vec3 vC;
      void main(){ vUv=uv*2.-1.; float t=time*(.012+.02*seed.w);
        vec3 p=vec3((fract(seed.x+t*.6)-.5)*3.4, fract(seed.y-t)*2.6, (fract(seed.z+t*.3)-.62)*2.8); p.x+=sin(time*.3+seed.w*40.)*.05;
        vC=vec3(0.); for(int i=0;i<${BEAMS};i++) vC+=lampColor[i]*beam(i,p); vC*=.5+.5*sin(time*(.6+seed.x)+seed.y*30.);
        vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.004+.007*seed.w*seed.w); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main(){ float d=1.-smoothstep(.1,1.,length(vUv)); gl_FragColor=vec4(vC*d*d,0.); }',
  })); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.layers.set(1); quad.dispose();
  return mesh;
}

// ---- the mirror floor -----------------------------------------------------
const FLOOR = {
  name: 'StudioFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ring: { value: null }, ink: { value: new THREE.Vector3() }, floorColor: { value: new THREE.Vector3() }, solid: { value: 1 }, shine: { value: 0.5 }, mirror: { value: 1 }, people: { value: [new THREE.Vector4(), new THREE.Vector4()] }, poolColor: { value: new THREE.Vector3() } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vM; varying vec3 vW; void main(){ vM=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `
uniform sampler2D tDiffuse; uniform sampler2D ring; uniform vec3 ink; uniform vec3 floorColor; uniform vec3 poolColor; uniform float solid; uniform float shine; uniform float mirror; uniform vec4 people[2]; varying vec4 vM; varying vec3 vW;
float hash(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  float r=length(vW.xz-vec2(0.,-.25)), edge=1.-smoothstep(1.1,3.6,r);
  float near=1e3, shade=0., mark=0.;
  for(int i=0;i<2;i++){ float here=step(.5,people[i].w); vec2 q=(vW.xz-people[i].xy)/people[i].z; near=min(near,length(q)*people[i].z+(1.-here)*9.);
    shade=max(shade,here*.62*exp(-dot(q*vec2(4.4,6.2),q*vec2(4.4,6.2)))); mark=max(mark,here*step(max(abs(q.x),abs(q.y)),.47)*texture2D(ring,q*vec2(1.,-1.)/.94+.5).a); }
  float pool=exp(-r*r*1.1);
  vec3 c=(floorColor+poolColor*pool); float a=edge*solid; c*=a;
  c*=1.-shade; a=a+shade*(1.-a);
  if(mirror>.5){
    vec2 uv=vM.xy/vM.w; vec4 sum=vec4(0.); float spread=.0010+.0085*smoothstep(.02,1.3,near), turn=hash(gl_FragCoord.xy)*6.283;
    for(int i=0;i<TAPS;i++){ float f=(float(i)+.5)/float(TAPS), an=turn+float(i)*2.39996; sum+=texture2D(tDiffuse,uv+vec2(cos(an),sin(an)*1.5)*sqrt(f)*spread); }
    sum/=float(TAPS); sum.rgb=min(sum.rgb,vec3(3.));
    vec3 E=normalize(cameraPosition-vW); float k=shine*(.35+.65*pow(1.-max(E.y,0.),3.))*edge*(1.-.45*smoothstep(.1,1.6,near));
    c=c*(1.-k*sum.a)+sum.rgb*k; a=a*(1.-k*sum.a)+k*sum.a;
  }
  float m=mark*.72; c=c*(1.-m)+ink*m; a=a*(1.-m)+m;
  gl_FragColor=vec4(c,a);
}` };

// ---- screen passes --------------------------------------------------------
const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const val = value => ({ value });

// Walks along each line of sight and collects the light the haze sends back.
// A person standing in a beam throws a shadow through it.
const HAZE = `${CONES}
uniform sampler2D depth; uniform mat4 back; uniform vec3 eye; uniform float haze; uniform float shift; varying vec2 vUv;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float cloud(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float shadow(vec3 p, vec3 l){ float s=1.; for(int i=0;i<2;i++){ if(people[i].w<.5) continue; vec3 d=l-p; vec2 v=people[i].xy-p.xz; float t=clamp(dot(v,d.xz)/max(dot(d.xz,d.xz),1e-4),0.,1.); vec3 q=p+d*t; float body=.15*people[i].z*(1.-smoothstep(people[i].w-.12,people[i].w+.04,q.y)); s=min(s,smoothstep(body*.55,body*1.35+.012,length(q.xz-people[i].xy))); } return s; }
void main(){
  float z=texture2D(depth,vUv).r; vec4 f=back*vec4(vUv*2.-1.,1.,1.); vec3 ray=normalize(f.xyz/f.w-eye); float far=length(eye)+3.4;
  if(z<1.){ vec4 w=back*vec4(vUv*2.-1.,z*2.-1.,1.); far=min(far,distance(w.xyz/w.w,eye)); }
  // The haze hangs behind the person, so black cloth stays black.
  float from=max(.05,length(eye.xz)-.16), step=(far-from)/float(STEPS); vec3 sum=vec3(0.);
  if(step>0.){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+shift);
    for(int s=0;s<STEPS;s++){ vec3 p=eye+ray*(from+(float(s)+j)*step); if(p.y<0.) break; float d=.62+.76*cloud(p*vec3(2.1,1.5,2.1)+vec3(time*.05,-time*.03,time*.02));
      for(int i=0;i<${BEAMS};i++){ float b=beam(i,p); if(b>.002) sum+=lampColor[i]*b*d*shadow(p,lampAt[i]); } } }
  gl_FragColor=vec4(sum*step*haze,1.);
}`;

const BRIGHT = 'uniform sampler2D src; uniform vec2 px; uniform float from; varying vec2 vUv; vec3 g(vec2 o){ vec3 c=min(texture2D(src,vUv+o*px).rgb,vec3(6.)); float m=max(c.r,max(c.g,c.b)); return c*smoothstep(from,from+.35,m)/(1.+m*.35); } void main(){ gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.25,1.); }';
const DOWN = 'uniform sampler2D src; uniform vec2 px; varying vec2 vUv; void main(){ vec4 c=texture2D(src,vUv)*4.; c+=texture2D(src,vUv+px*vec2(1,1))+texture2D(src,vUv+px*vec2(-1,1))+texture2D(src,vUv+px*vec2(1,-1))+texture2D(src,vUv+px*vec2(-1,-1)); gl_FragColor=c/8.; }';
const UP = 'uniform sampler2D src; uniform sampler2D under; uniform vec2 px; uniform float keep; varying vec2 vUv; void main(){ vec4 c=vec4(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture2D(src,vUv+px*vec2(x,y))*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=texture2D(under,vUv)+c/16.*keep; }';

// Film colour: cool shadows, warm lights, a soft shoulder, darker corners, fine grain.
// Middle tones are left alone so a garment keeps the colour it is sold in.
const FILM = `
uniform sampler2D src; uniform sampler2D glow; uniform sampler2D light; uniform vec2 px; uniform float bloom; uniform float beams; uniform float time; uniform float corner; uniform float grain; uniform vec3 low; uniform vec3 high; uniform float solid; uniform float clean; varying vec2 vUv;
float n(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec4 s=texture2D(src,vUv); vec3 c=s.rgb;
  if(beams>.5){ vec3 v=vec3(0.); v+=texture2D(light,vUv+px*vec2(.8,.3)).rgb+texture2D(light,vUv+px*vec2(-.8,-.3)).rgb+texture2D(light,vUv+px*vec2(-.3,.8)).rgb+texture2D(light,vUv+px*vec2(.3,-.8)).rgb; v*=.25; c+=v*(1.-.7*clamp(c,0.,1.)); }
  c+=texture2D(glow,vUv).rgb*bloom;
  // The brightest channel is eased down and the others follow it, so orange leather
  // shines orange and never drifts to yellow.
  float m=max(c.r,max(c.g,c.b)); if(clean>.5){ if(m>1.) c=mix(c/m,vec3(1.),.55*smoothstep(1.1,3.2,m)); } else if(m>.86){ float e=.86+.13*(1.-exp(-(m-.86)/.16)); c=mix(c*(e/m),vec3(e),.55*smoothstep(1.1,3.2,m)); }
  float l=dot(c,vec3(.299,.587,.114));
  c+=low*(1.-smoothstep(0.,.42,l))*mix(s.a,1.,solid)+high*smoothstep(.55,1.,l)*s.a;
  c=mix(vec3(l),c,1.05); c=mix(c,c*c*(3.-2.*c),.14);
  vec2 q=vUv-.5; c*=1.-corner*smoothstep(.16,.62,dot(q,q)*1.7);
  float g=(n(gl_FragCoord.xy+fract(time)*61.)-.5); c+=g*grain*s.a;
  float a=mix(s.a,1.,solid);
  gl_FragColor=vec4(clamp(c,0.,1.),a);
}`;

export const canFilm = renderer => {
  const gl = renderer.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  return !/swiftshader|llvmpipe|software|basic render/i.test(name);
};

export class Cinema {
  // open: the page shows through behind the people, as on the landing page.
  constructor(renderer, scene, { open = false, phone = false } = {}) {
    this.renderer = renderer; this.scene = scene; this.open = open; this.phone = phone; this.count = 0;
    this.film = canFilm(renderer); this.level = !this.film ? 3 : phone ? 1 : 0; // 0 everything, 1 phone, 2 no beams, 3 plain
    const time = this.time = val(0), people = this.people = val([new THREE.Vector4(), new THREE.Vector4()]);
    const v = () => Array.from({ length: BEAMS }, () => new THREE.Vector3());
    this.lamps = { lampAt: val(v()), lampTo: val(v()), lampColor: val(v()), lampWide: val([0.02, 0.02, 0.02]), people, time };
    this.glow = val(new THREE.Vector3()); this.stops = [val(new THREE.Vector3()), val(new THREE.Vector3()), val(new THREE.Vector3())];
    this.parts = new THREE.Group(); scene.add(this.parts);

    const plane = new THREE.PlaneGeometry(7.6, 7.6), size = phone || open ? 512 : 1024;
    this.floor = new Reflector(plane, { textureWidth: size, textureHeight: size, multisample: phone ? 0 : 4, clipBias: 0.001, shader: FLOOR });
    this.floor.rotation.x = -Math.PI / 2; this.floor.renderOrder = -5; this.floor.layers.set(1);
    Object.assign(this.floor.material, { transparent: true, premultipliedAlpha: true, depthWrite: false, defines: { TAPS: phone ? 9 : 20 } });
    this.floor.material.uniforms.people = people; this.floor.material.uniforms.solid.value = open ? 0 : 1;
    const mirror = this.floor.onBeforeRender; this.seen = new WeakSet();
    this.floor.onBeforeRender = (r, s, camera) => {
      if (this.level > 2 || (this.level && this.count % 2 && !this.sharp)) return; // on a phone the mirror is redrawn every other frame
      if (!this.seen.has(camera)) { this.floor.getReflectionCamera(camera).layers.set(0); this.seen.add(camera); }
      mirror.call(this.floor, r, s, camera);
    };
    this.parts.add(this.floor);

    if (!open) {
      this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { a: this.stops[0], b: this.stops[1], c: this.stops[2] }, vertexShader: FULL,
        fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec2 vUv; void main(){ float d=length((vUv-vec2(.5,.58))/vec2(.62,.66)); gl_FragColor=vec4(d<.6?mix(a,b,smoothstep(0.,.6,d)):mix(b,c,smoothstep(.6,1.25,d)),1.); }',
      })); this.back.frustumCulled = false; this.back.renderOrder = -10; this.back.layers.set(1);
      this.row = lampRow(phone ? 26 : 34, { glow: this.glow, even: this.even = val(0), time }); this.dust = dustCloud(phone ? 90 : 220, this.lamps);
      this.parts.add(this.back, this.row, this.dust);
    }

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.flat = new THREE.Scene(); this.flat.add(this.quad); this.eye = new THREE.Camera();
    if (this.film) this.build();
  }

  build() {
    const half = { type: THREE.HalfFloatType, depthBuffer: false }, none = val(null);
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    if (!this.open) { this.main.depthTexture = new THREE.DepthTexture(4, 4); this.light = new THREE.WebGLRenderTarget(4, 4, half); }
    this.downs = Array.from({ length: this.phone ? 4 : 5 }, () => new THREE.WebGLRenderTarget(4, 4, half)); this.ups = this.downs.slice(1).map(() => new THREE.WebGLRenderTarget(4, 4, half));
    this.mats = {
      haze: pass(HAZE, { ...this.lamps, depth: val(this.main.depthTexture), back: val(new THREE.Matrix4()), eye: val(new THREE.Vector3()), haze: val(1), shift: val(0) }, { STEPS: this.phone ? 14 : 26 }),
      bright: pass(BRIGHT, { src: val(this.main.texture), px: val(new THREE.Vector2()), from: val(1) }),
      down: pass(DOWN, { src: { ...none }, px: val(new THREE.Vector2()) }), up: pass(UP, { src: { ...none }, under: { ...none }, px: val(new THREE.Vector2()), keep: val(0.9) }),
      film: pass(FILM, { src: val(this.main.texture), glow: val(this.ups[0].texture), light: val(this.light?.texture || null), px: val(new THREE.Vector2()), bloom: val(0.5), beams: val(0), time: this.time, clean: val(0), corner: val(0.3), grain: val(0.02), low: val(new THREE.Vector3()), high: val(new THREE.Vector3()), solid: val(this.open ? 0 : 1) }),
    };
  }

  // Colours of the set. s is one of SCENES.
  setScene(s, spots, ring) {
    const f = this.floor.material.uniforms, dark = s.ink === '#ffffff', m = s.film;
    this.stops.forEach((stop, i) => stop.value.copy(rgb((m.stops || s.stops)[i])));
    f.ring.value = ring; f.ink.value.copy(rgb(m.mark || s.ink, dark && !this.open ? 1.5 : 1)); f.floorColor.value.copy(rgb(m.floor)); f.poolColor.value.copy(rgb(m.beam, dark ? 0.10 : 0.05)); f.shine.value = this.open ? 0.34 : m.shine;
    this.glow.value.copy(rgb(m.lamp, m.power)); if (this.even) this.even.value = dark ? 0 : 1; // on a pale set a dimmed lamp would read as a dark scratch
    this.people.value.forEach((p, i) => { const q = spots[i]; if (q) p.set(q.x, 0, q.scale, q.tall); else p.set(0, 0, 1, 0); });
    const at = [[-1.45, 3.35, -1.5], [1.45, 3.35, -1.5], [0, 3.7, -0.75]], first = spots[0].x, last = spots.at(-1).x, to = [[last, 0.1, 0.1], [first, 0.1, 0.1], [0, 0, 0]], L = this.lamps;
    at.forEach((p, i) => { L.lampAt.value[i].set(...p); L.lampTo.value[i].set(...to[i]).sub(L.lampAt.value[i]).normalize(); L.lampColor.value[i].copy(rgb(i === 1 ? m.beam2 || m.beam : m.beam, i === 2 ? 0.8 : 1)); L.lampWide.value[i] = i === 2 ? (spots.length > 1 ? 0.034 : 0.018) : 0.011; });
    this.look = m; this.dark = dark; if (this.row) { this.row.visible = !m.plain; this.dust.visible = !m.plain && this.level < 3; }
    if (!this.film) return;
    const u = this.mats.film.uniforms; this.mats.haze.uniforms.haze.value = m.haze; this.mats.bright.uniforms.from.value = dark ? 0.92 : 1.02;
    u.bloom.value = m.bloom; u.corner.value = this.open ? 0 : m.corner; u.clean.value = m.plain ? 1 : 0; u.grain.value = m.plain ? 0 : dark ? 0.030 : 0.016; u.low.value.set(...(m.low || [0, 0.004, 0.012])); u.high.value.set(...(m.high || [0.010, 0.004, -0.008]));
  }

  light3d() {
    const m = this.look; LIGHT.film.value = this.level < 3 ? 1 : 0; if (!m || !LIGHT.film.value) return;
    const { sharp, soft } = lightMaps(); LIGHT.env.value = sharp; LIGHT.envSoft.value = soft;
    LIGHT.key.value.copy(rgb(m.key || '#fffdf9')); LIGHT.fill.value = m.fill; LIGHT.rimL.value.copy(rgb(m.beam, m.rim)); LIGHT.rimR.value.copy(rgb(m.beam2 || m.beam, m.rim));
  }

  resize(w, h) {
    if (!this.film) return; const W = Math.max(4, Math.round(w)), H = Math.max(4, Math.round(h)); if (this.w === W && this.h === H) return; this.w = W; this.h = H;
    this.main.setSize(W, H); this.light?.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1));
    this.downs.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); this.ups.forEach((t, i) => t.setSize(this.downs[i].width, this.downs[i].height));
  }

  draw(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.flat, this.eye); }

  render(camera, time, sharp = false) {
    const { renderer: r, scene, level } = this; this.time.value = time; this.sharp = sharp; this.floor.material.uniforms.mirror.value = level < 3 ? 1 : 0; this.light3d();
    if (level > 2) { r.setRenderTarget(null); r.render(scene, camera); LIGHT.film.value = 0; return; }
    r.setRenderTarget(this.main); r.render(scene, camera);
    const { haze, bright, down, up, film } = this.mats, beams = !this.open && level < 2 && this.look.haze > 0;
    if (beams) { const u = haze.uniforms; u.back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.eye.value.setFromMatrixPosition(camera.matrixWorld); u.shift.value = sharp ? 0 : (this.count % 8) * 0.618; this.draw(haze, this.light); film.uniforms.px.value.set(1 / this.light.width, 1 / this.light.height); }
    film.uniforms.beams.value = beams ? 1 : 0;
    bright.uniforms.px.value.set(0.5 / this.downs[0].width, 0.5 / this.downs[0].height); this.draw(bright, this.downs[0]);
    for (let i = 1; i < this.downs.length; i += 1) { const a = this.downs[i - 1]; down.uniforms.src.value = a.texture; down.uniforms.px.value.set(1 / a.width, 1 / a.height); this.draw(down, this.downs[i]); }
    let below = this.downs.at(-1);
    for (let i = this.ups.length - 1; i >= 0; i -= 1) { up.uniforms.src.value = below.texture; up.uniforms.under.value = this.downs[i].texture; up.uniforms.px.value.set(1 / below.width, 1 / below.height); this.draw(up, this.ups[i]); below = this.ups[i]; }
    this.draw(film, null); this.count += 1; LIGHT.film.value = 0;
  }

  // A device that cannot keep up gets a lighter picture, never a frozen one.
  ease() { this.level = Math.min(3, Math.max(this.level, 1) + 1); if (this.dust) this.dust.visible = this.level < 3 && !this.look?.plain; }

  dispose() {
    this.scene.remove(this.parts); this.floor.dispose(); this.parts.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.quad.geometry.dispose();
    if (this.film) { [this.main, this.light, ...this.downs, ...this.ups].forEach(t => t?.dispose()); this.main.depthTexture?.dispose(); Object.values(this.mats).forEach(m => m.dispose()); }
  }
}
