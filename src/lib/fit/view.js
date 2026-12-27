import * as THREE from 'three';
import { bodyOf, dress } from './dress';

// Draws the photo as a surface with depth, with the clothes wrapped round it.
// "Photo" keeps the picture as taken and shifts it as you turn; "3D" lifts the
// person out of the picture so they can be turned further.
const PLACE = `uniform vec2 size,turn;uniform vec4 frame;uniform float solo,deep;
vec4 place(vec3 p){vec2 flat2=p.xy+vec2(tan(turn.x),-tan(turn.y))*p.z*.9;vec3 q=vec3(p.xy-frame.xy,p.z-deep);float a=cos(turn.x),b=sin(turn.x),c=cos(turn.y),d=sin(turn.y);q=vec3(q.x*a+q.z*b,q.y,q.z*a-q.x*b);q=vec3(q.x,q.y*c-q.z*d,q.z*c+q.y*d);float near=1./(1.-q.z/(size.y*2.4));vec2 round2=q.xy*near*frame.z+size*vec2(.5,frame.w);vec2 s=mix(flat2,round2,solo);return vec4(s.x/size.x*2.-1.,1.-s.y/size.y*2.,-mix(p.z,q.z,solo)/(size.x+size.y)*1.5,1.);}`;
const PHOTO = {
  vertexShader: `${PLACE}varying vec2 at;varying float z;void main(){at=position.xy/size;z=position.z;gl_Position=place(position);}`,
  fragmentShader: `precision highp float;uniform sampler2D photo,body,veil;uniform vec2 size;uniform float solo,cm,sweep,dots,bare;varying vec2 at;varying float z;
void main(){vec3 c=texture2D(photo,at).rgb;vec4 m=texture2D(body,at);float person=smoothstep(.42,.62,m.a),s=0.;
for(int i=0;i<20;i++){float k=float(i)+.5,r=sqrt(k/20.)*3.4*cm,a=k*2.39996;vec2 q=at+(vec2(cos(a),sin(a))*r-vec2(0.,1.3*cm))/size;s+=texture2D(veil,vec2(q.x,1.-q.y)).r;}
c*=1.-s/20.*.42*person*(1.-max(m.r,max(m.g,m.b)))*(1.-bare);
if(dots>0.){float y=at.y-sweep,seen=smoothstep(.0,-.012,y),h=z/cm;vec2 g=abs(fract(at*size/(cm*2.3))-.5);float mesh=max(smoothstep(.455,.49,g.x),smoothstep(.455,.49,g.y)),ring=smoothstep(.40,.48,abs(fract(h*.62+at.y*3.)-.5)),fresh=smoothstep(-.22,0.,y)*seen;vec3 ink=mix(vec3(1.),vec3(1.,.42,.10),fresh);float on=person*seen*dots*(mesh*.42+ring*.30);c=mix(c,mix(c*.62,vec3(1.),.10),person*seen*dots*.55);c=mix(c,ink,on);c+=vec3(1.,.48,.16)*exp(-y*y*26000.)*dots*(.35+.65*person);}
float a=mix(1.,smoothstep(.5,.72,m.a),solo);if(a<.01)discard;gl_FragColor=vec4(c,a);}`,
};
const CLOTH = {
  vertexShader: `${PLACE}attribute float show;varying vec2 at,tex;varying vec3 n;varying float on;void main(){at=position.xy/size;tex=uv;n=normal;on=show;gl_Position=place(position);}`,
  fragmentShader: `precision highp float;uniform sampler2D art,body,tone;uniform vec3 light;uniform float limb,mask,fade,cm;uniform vec2 neck[8];uniform vec3 oval;uniform int sides;uniform vec2 turn;varying vec2 at,tex;varying vec3 n;varying float on;
float hole(vec2 p){if(oval.x>0.){return smoothstep(1.03,.97,length((p-vec2(.5,oval.z))/oval.xy));}if(sides<3)return 0.;bool inside=false;for(int i=0;i<8;i++){if(i>=sides)break;vec2 a=neck[i],b=i+1<sides?neck[i+1]:neck[0];if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside?1.:0.;}
void main(){vec4 c=texture2D(art,tex);if(on<.5)discard;c.a=smoothstep(.25,.8,c.a);vec4 m=texture2D(body,at);float front=max(m.r,max(limb==0.?0.:m.g,limb==1.?0.:m.b))*smoothstep(.55,.8,m.a);
float a=c.a*(1.-hole(tex))*(1.-smoothstep(.35,.65,front))*fade;if(a<.02)discard;if(mask>.5){gl_FragColor=vec4(a);return;}
vec3 q=normalize(n);q.z=abs(q.z);float lit=.70+.30*pow(clamp(q.z*.86-q.y*.20-q.x*.10+.10,0.,1.),.75);float shade=texture2D(tone,at).r*1.5;
gl_FragColor=vec4(c.rgb*light*lit*shade*1.03,a);}`,
};

export class FitView {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.renderer.setClearColor(0xffffff, 0);
    this.camera = new THREE.Camera(); this.shared = { size: { value: new THREE.Vector2(1, 1) }, turn: { value: new THREE.Vector2() }, frame: { value: new THREE.Vector4() }, solo: { value: 0 }, deep: { value: 0 }, cm: { value: 1 }, body: { value: null }, mask: { value: 0 } };
    this.photo = new THREE.Scene(); this.worn = []; this.made = new Map(); this.job = 0; this.bare = { value: 0 }; this.want = { x: 0, y: 0, solo: 0 }; this.cast = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
    this.onLost = e => e.preventDefault(); this.onBack = () => this.draw(); canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack);
  }

  setScan(scan) {
    this.clear(); this.scan = scan; this.body = bodyOf(scan); const { w, h, grid, cm, depth, mask, front, limbs, shade, P, back } = scan, u = this.shared;
    const picture = new THREE.CanvasTexture(scan.canvas); picture.flipY = false; picture.minFilter = THREE.LinearFilter; picture.generateMipmaps = false;
    const px = new Uint8Array(grid.w * grid.h * 4), one = new Uint8Array(grid.w * grid.h * 4), byte = v => Math.min(255, Math.max(0, Math.round(v * 255))), [a, b] = back ? [limbs[0], limbs[1]] : [limbs[1], limbs[0]];
    for (let i = 0; i < depth.length; i += 1) { px.set([byte(front[i]), byte(a[i]), byte(b[i]), byte(mask[i])], i * 4); one[i * 4] = byte(shade[i] / 1.5); one[i * 4 + 3] = 255; }
    const map = data => { const t = new THREE.DataTexture(data, grid.w, grid.h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.tone = map(one); u.body.value = map(px); u.size.value.set(w, h); u.cm.value = cm;
    // Keep the person in the middle when they are lifted out of the photo.
    let x0 = grid.w, x1 = 0, y0 = grid.h, y1 = 0; for (let y = 0; y < grid.h; y += 1) for (let x = 0; x < grid.w; x += 1) if (mask[y * grid.w + x] > 0.6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = grid.s, bw = (x1 - x0) / s, bh = (y1 - y0) / s; u.frame.value.set((P[11].x + P[12].x) / 2 * 0.4 + ((x0 + x1) / 2 / s) * 0.6, (y0 + y1) / 2 / s, Math.min(1.5, (w * 0.86) / bw, (h * 0.92) / bh), 0.5); u.deep.value = 5 * cm;
    const cols = 150, rows = Math.max(40, Math.round((cols * h) / w)), g = new THREE.PlaneGeometry(1, 1, cols, rows), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = (p.getX(i) + 0.5) * w, y = (0.5 - p.getY(i)) * h; p.setXYZ(i, x, y, this.body.at(depth, { x, y })); }
    this.back = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PHOTO, uniforms: { ...u, photo: { value: picture }, veil: { value: this.cast.texture }, sweep: { value: 0 }, dots: { value: 0 }, bare: this.bare }, transparent: true, side: THREE.DoubleSide })); this.back.frustumCulled = false; this.photo.add(this.back); this.cast.setSize(Math.round(w / 3), Math.round(h / 3)); this.resize();
  }

  // Puts these parts on the person, lowest layer first.
  async wear(parts, loose = 1) {
    const job = ++this.job, covered = parts.some(p => p.layer === 2), done = await Promise.all(parts.map(async part => { const under = covered && part.layer === 1, key = `${part.front}|${loose}|${under}`; if (!this.made.has(key)) this.made.set(key, dress(this.scan, this.body, part, loose, under).then(d => this.build(d)).catch(error => { this.made.delete(key); throw error; })); return this.made.get(key); }));
    if (job !== this.job || this.gone) return false; this.worn = done.sort((a, b) => a.layer - b.layer); this.fade = 0; this.dirty = true; this.shadow(); this.draw(); return true;
  }

  build({ pic, neck, layer, pieces }) {
    const art = new THREE.CanvasTexture(pic.canvas); art.flipY = false; art.anisotropy = 8; const points = Array.from({ length: 8 }, (_, i) => new THREE.Vector2(...(Array.isArray(neck) && neck[i] ? neck[i] : [0, 0])));
    const steps = [0, 1, 2].map(order => pieces.filter(p => p.order === order)).filter(l => l.length).map(list => { const scene = new THREE.Scene(); list.forEach(p => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); g.setAttribute('show', new THREE.Float32BufferAttribute(p.show, 1)); g.setIndex(p.index); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...CLOTH, uniforms: { ...this.shared, art: { value: art }, tone: { value: this.tone }, light: { value: new THREE.Vector3(...this.scan.light) }, limb: { value: p.limb }, fade: { value: 1 }, neck: { value: points }, sides: { value: Array.isArray(neck) ? neck.length : 0 }, oval: { value: neck && !Array.isArray(neck) ? new THREE.Vector3(neck.rx, neck.ry, neck.y) : new THREE.Vector3() } }, transparent: true, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m);
    }); return scene; });
    return { layer, steps, art };
  }

  clothes() { this.worn.forEach(w => w.steps.forEach(s => { this.renderer.clearDepth(); this.renderer.render(s, this.camera); })); }
  shadow() {
    const u = this.shared, keep = [u.turn.value.x, u.turn.value.y, u.solo.value]; u.turn.value.set(0, 0); u.solo.value = 0; u.mask.value = 1; this.renderer.setRenderTarget(this.cast); this.renderer.setClearColor(0, 0); this.renderer.clear(); this.clothes(); this.renderer.setRenderTarget(null); this.renderer.setClearColor(0xffffff, 0); u.mask.value = 0; u.turn.value.set(keep[0], keep[1]); u.solo.value = keep[2];
  }
  draw() { if (!this.scan || this.gone) return; const r = this.renderer; r.clear(); r.render(this.photo, this.camera); if (!this.bare.value) this.clothes(); }

  resize(width) { if (width) this.width = width; if (!this.scan || !this.width) return; const { w, h } = this.scan, k = Math.min(window.devicePixelRatio || 1, 2, 1600 / Math.max(this.width, (this.width * h) / w)); this.renderer.setPixelRatio(1); this.renderer.setSize(Math.round(this.width * k), Math.round((this.width * k * h) / w), false); this.draw(); }

  // The scan people see: a line of light passes down the body and maps it.
  scanning(ms = 2600) {
    const u = this.back.material.uniforms, t0 = performance.now(); return new Promise(resolve => { const step = () => { if (this.gone) return resolve(); const t = Math.min(1, (performance.now() - t0) / ms); u.sweep.value = -0.02 + 1.05 * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2); u.dots.value = Math.min(1, t * 8); this.shared.turn.value.x = Math.sin(t * Math.PI * 2) * 0.22; this.draw(); if (t < 1) setTimeout(() => requestAnimationFrame(step), 0); else resolve(); }; step(); });
  }
  settle(ms = 500) { const u = this.back.material.uniforms, t0 = performance.now(); const step = () => { if (this.gone) return; const t = Math.min(1, (performance.now() - t0) / ms); u.dots.value = 1 - t; this.draw(); if (t < 1) requestAnimationFrame(step); }; step(); }

  aim(x, y, solo) {
    this.want = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), solo }; if (this.moving) return; this.moving = true; let last = performance.now();
    const step = now => { if (this.gone) return; const k = 1 - Math.exp(-Math.min(0.1, Math.max(0.001, (now - last) / 1000)) * 11), u = this.shared, s = this.want.solo, tx = this.want.x * (s ? 0.72 : 0.30), ty = this.want.y * (s ? 0.26 : 0.12); last = now; u.turn.value.x += (tx - u.turn.value.x) * k; u.turn.value.y += (ty - u.turn.value.y) * k; u.solo.value += (s - u.solo.value) * k; const left = Math.abs(tx - u.turn.value.x) + Math.abs(ty - u.turn.value.y) + Math.abs(s - u.solo.value); if (left < 0.002) { u.turn.value.set(tx, ty); u.solo.value = s; this.moving = false; } this.draw(); if (this.moving) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  compare(on) { this.bare.value = on ? 1 : 0; this.draw(); }

  // The finished picture at full size.
  picture() { const { w, h } = this.scan, keep = this.width; this.renderer.setSize(w, h, false); this.draw(); const out = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = out.getContext('2d'); pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, w, h); pen.drawImage(this.renderer.domElement, 0, 0); this.resize(keep); return new Promise(resolve => out.toBlob(resolve, 'image/jpeg', 0.93)); }

  clear() { this.job += 1; this.worn = []; this.made.forEach(p => p.then(d => { d.art.dispose(); d.steps.forEach(s => s.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); })); }).catch(() => {})); this.made.clear(); if (this.back) { this.photo.remove(this.back); this.back.geometry.dispose(); this.back.material.uniforms.photo.value.dispose(); this.back.material.dispose(); this.shared.body.value?.dispose(); this.tone?.dispose(); this.back = null; } }
  dispose() { this.gone = true; this.clear(); this.cast.dispose(); const c = this.renderer.domElement; c.removeEventListener('webglcontextlost', this.onLost); c.removeEventListener('webglcontextrestored', this.onBack); this.renderer.dispose(); }
}
