import { tr } from './i18n.js';
// Сцена: рендер, свет, камера-режиссёр, постобработка и воспроизведение событий боя.
import * as THREE from 'three';
import { loadTextures, material } from './materials.js';
import { Rig, loadModel, Human, Beast, setShells } from './rig.js';
import { Arena, skyMesh, SUN, SKY, R, cut } from './arena.js';
import { FX, hue, HUE } from './fx.js';
import { Cape } from './cape.js';
const V = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const BASE = 'assets/';
const FS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Постобработка. Размер холста не меняется никогда: при нехватке скорости уменьшается только внутренний буфер сцены.
class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.k = 1; const H = THREE.HalfFloatType, T = o => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o }), Z = q.dof || q.ao; this.main = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: q.msaa }); if (Z) { this.main.depthTexture = new THREE.DepthTexture(4, 4); this.main.depthTexture.type = THREE.UnsignedIntType; }
    if (q.ao) { this.ao = T({ format: THREE.RGFormat }); this.ao2 = T({ format: THREE.RGFormat }); } if (q.dof) { this.d = T(); this.d2 = T(); } this.a = T(); this.b = T(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.sc = new THREE.Scene(); this.sc.add(this.quad); this.sc.matrixWorldAutoUpdate = false; const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }), V2 = () => ({ value: new THREE.Vector2(1, 1) });
    const LIN = 'float lin(float d){ return .3*120./(120.-d*119.7); }';
    // битые точки (NaN, бесконечность) отсекаются здесь: иначе размытие свечения превращает одну точку в мигающее пятно
    this.br = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i/2)*2.-1.,mod(float(i),2.)*2.-1.); vec3 s=clamp(texture2D(t,u+o*p).rgb,0.,3.); float l=max(s.r,max(s.g,s.b)); if(!(l>=0.&&l<=3.)){ s=vec3(0.); l=0.; } float k=1./(1.+l); c+=s*k; w+=k; } c/=w; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,1.8,l),1.); }', { t: { value: null }, p: V2() });
    this.bl = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,u).rgb*.18; for(int i=1;i<7;i++){ float f=float(i); float w=.16*exp(-f*f*.085); c+=(texture2D(t,u+p*f*1.6).rgb+texture2D(t,u-p*f*1.6).rgb)*w; } gl_FragColor=vec4(c,1.); }', { t: { value: null }, p: V2() });
    if (q.ao) { // затенение в углах и под ногами; глубина лежит рядом во втором канале, поэтому сглаживание дешёвое
      this.aoM = M(`varying vec2 u; uniform sampler2D t; uniform vec2 tv,p; ${LIN} vec3 vp(vec2 c){ c=(floor(c/p+.25)+.5)*p; float d=lin(texture2D(t,c).r); return vec3((c*2.-1.)*tv*d,-d); }
      void main(){ vec3 P=vp(u); float d=-P.z; if(d>30.){ gl_FragColor=vec4(1.,d,0.,1.); return; } vec2 g=p*2.; vec3 l=P-vp(u-vec2(g.x,0.)),r=vp(u+vec2(g.x,0.))-P,b=P-vp(u-vec2(0.,g.y)),a=vp(u+vec2(0.,g.y))-P; vec3 N=cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(a.z)?b:a); N/=max(length(N),1e-9);
       float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); float s=0.; float R=.55; for(int i=0;i<${q.ao};i++){ float f=(float(i)+.5+n*.5)/${q.ao}.; float an=(float(i)+n)*2.39996+n*6.283; vec2 o=vec2(cos(an),sin(an))*f*R/(d*tv*2.); vec3 Q=vp(u+o)-P; float q=dot(Q,Q); s+=max(0.,dot(Q,N)-.012*d*.35)/(q+.012)*smoothstep(R*R*1.6,0.,q)*.32; } gl_FragColor=vec4(clamp(1.-s*3.4/${q.ao}.,0.,1.),d,0.,1.); }`, { t: { value: null }, tv: V2(), p: V2() });
      this.aoB = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec2 m=texture2D(t,u).rg; float s=m.r*.25,w=.25; for(int i=0;i<8;i++){ float a=float(i)*.7854+.39; vec2 v=texture2D(t,u+vec2(cos(a),sin(a))*p*(i%2==0?1.3:2.4)).rg; float k=max(0.,1.-abs(v.g-m.g)*4./(1.+m.g*.1))+.001; s+=v.r*k; w+=k; } gl_FragColor=vec4(s/w,m.g,0.,1.); }', { t: { value: null }, p: V2() });
    }
    // размытие дали считается в буфере вчетверо меньшей площади
    if (q.dof) this.dfM = M(`varying vec2 u; uniform sampler2D t,z; uniform float asp,foc; ${LIN} void main(){ float d0=lin(texture2D(z,u).r); float co=clamp((d0-foc-1.6)/(foc*1.5+4.),0.,1.)*.0062; vec3 s=min(texture2D(t,u).rgb,vec3(5.)); if(co>.0004){ float w=1./(1.+max(s.r,max(s.g,s.b))); s*=w; for(int i=0;i<10;i++){ float f=float(i)+.5; float r=sqrt(f/10.),a=f*2.39996; vec2 o=u+vec2(cos(a)/asp,sin(a))*r*co; float k=smoothstep(foc+.6,foc+2.2,lin(texture2D(z,o).r)); vec3 q=min(texture2D(t,o).rgb,vec3(5.)); k/=1.+max(q.r,max(q.g,q.b)); s+=q*k; w+=k; } s/=w; } gl_FragColor=vec4(s,smoothstep(0.,.0012,co)+.002); }`, { t: { value: null }, z: { value: this.main.depthTexture }, asp: { value: 1 }, foc: { value: 6 } });
    // второй проход убирает рябь: листва и камни вдали не мерцают при движении камеры
    if (q.dof) this.dfB = M('varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec4 m=texture2D(t,u); vec3 s=m.rgb*m.a; float w=m.a; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 c=texture2D(t,u+vec2(cos(a),sin(a))*p*(i%2==0?1.5:2.6)); float k=c.a*(i%2==0?.9:.6); s+=c.rgb*k; w+=k; } gl_FragColor=vec4(mix(m.rgb,s/w,min(1.,m.a)),1.); }', { t: { value: null }, p: V2() });
    this.fin = M(`varying vec2 u; uniform sampler2D t,b,z,ao,df; uniform float red,dim,asp,foc,cin,shp; uniform vec2 px; ${LIN} vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); } float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec3 c=texture2D(t,u).rgb; if(!(c.r+c.g+c.b>=0.&&c.r+c.g+c.b<1e4)) c=vec3(0.);
       if(shp>.01){ vec3 e=c/(1.+c),n=texture2D(t,u+vec2(0.,px.y)).rgb,s=texture2D(t,u-vec2(0.,px.y)).rgb,w=texture2D(t,u-vec2(px.x,0.)).rgb,q=texture2D(t,u+vec2(px.x,0.)).rgb; n=n/(1.+n); s=s/(1.+s); w=w/(1.+w); q=q/(1.+q); vec3 mn=min(e,min(min(n,s),min(w,q))),mx=max(e,max(max(n,s),max(w,q))); vec3 k=-sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-3)),0.,1.))*shp*.2; vec3 o=clamp((e+(n+s+w+q)*k)/(1.+4.*k),mn,mx); if(o.r+o.g+o.b>=0.) c=min(o,vec3(.995))/(1.-min(o,vec3(.995))); }
       ${Z ? 'float d0=lin(texture2D(z,u).r);' : ''}
       ${q.dof ? 'c=mix(c,texture2D(df,u).rgb,smoothstep(.04,.22,(d0-foc-1.6)/(foc*1.5+4.)));' : ''}
       ${q.ao ? 'float A=texture2D(ao,u).r; c*=mix(vec3(1.),mix(vec3(.20,.17,.30),vec3(1.),A),1.-smoothstep(.7,2.2,max(c.r,max(c.g,c.b))));' : ''}
       ${Z ? 'if(cin>.01) c*=mix(vec3(1.),vec3(.78,.80,.88),cin*smoothstep(foc+1.2,foc+5.,d0));' : ''}
       c+=texture2D(b,u).rgb*.50; vec2 q=(u-.5)*vec2(min(asp,1.4),1.); float v=dot(q,q); c*=1.-smoothstep(.10,.72,v)*.62; c=aces(c*.98); float l=dot(c,vec3(.2126,.7152,.0722)); float gn=smoothstep(.02,.16,(c.g-c.b)-max(0.,c.r-c.g)*2.6)*smoothstep(.80,.50,l); c=mix(vec3(l),c,1.10); c=mix(c,mix(vec3(l),c,.80)*vec3(.92,.94,.93),gn); c=mix(c,c*c*(3.-2.*c),.35); c=max(c,0.); c=mix(c,c*vec3(.86,.96,1.16),(1.-smoothstep(0.,.40,l))*.6); c=mix(c,c*vec3(1.05,1.01,.93),smoothstep(.35,1.,l)); c=mix(c,vec3(l*.55,.02,.01),red*smoothstep(.10,.6,v)); c*=dim; c=pow(c,vec3(1./2.2)); c+=(h(floor(gl_FragCoord.xy))-.5)*.006; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, shp: { value: 0 }, px: V2(), red: { value: 0 }, dim: { value: 1 }, asp: { value: 1 }, cin: { value: 0 }, ao: { value: q.ao ? this.ao.texture : null }, df: { value: q.dof ? this.d2.texture : null }, z: { value: Z ? this.main.depthTexture : null }, foc: { value: 6 } });
  }
  size(W, H) { this.W = W; this.H = H; const w = Math.max(4, W * this.k | 0), h = Math.max(4, H * this.k | 0), n = (d, t, m) => { const x = Math.max(2, w >> d), y = Math.max(2, h >> d); t.setSize(x, y); m?.uniforms.p.value.set(1 / x, 1 / y); return [1 / x, 1 / y]; }; if (this.main.width === w && this.main.height === h) return; this.main.setSize(w, h); this.px = n(2, this.a); n(2, this.b); this.br.uniforms.p.value.set(1 / w, 1 / h); this.fin.uniforms.asp.value = W / H; this.fin.uniforms.px.value.set(1 / w, 1 / h); this.fin.uniforms.shp.value = Math.min(1, this.sharp + (1 - this.k) * (this.sharp ? 1 : 2)); if (this.d) { n(1, this.d); n(1, this.d2, this.dfB); this.dfM.uniforms.asp.value = W / H; } if (this.noao) this.noao = 1; if (this.ao) { n(1, this.ao2, this.aoB); n(1, this.ao); this.aoM.uniforms.p.value.set(1 / w, 1 / h); } }
  scale(k) { this.k = k; if (this.W) this.size(this.W, this.H); }
  pass(m, t, out) { m.uniforms.t.value = t; this.quad.material = m; this.r.setRenderTarget(out); this.r.render(this.sc, this.cam); }
  render(scene, cam, foc) {
    const r = this.r, m = this.main; this.fin.uniforms.foc.value = foc; r.setRenderTarget(m); r.render(scene, cam); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.ao && this.noao) { if (this.noao === 1) { const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0xffffff, 1); r.setRenderTarget(this.ao); r.clear(true, false, false); r.setClearColor(c, a); this.noao = 2; } } else if (this.ao) { const t = Math.tan(cam.fov * Math.PI / 360); this.aoM.uniforms.tv.value.set(t * cam.aspect, t); this.pass(this.aoM, m.depthTexture, this.ao2); this.pass(this.aoB, this.ao2.texture, this.ao); }
    if (this.d) { this.dfM.uniforms.foc.value = foc; this.pass(this.dfM, m.texture, this.d); this.pass(this.dfB, this.d.texture, this.d2); }
    this.pass(this.br, m.texture, this.a); for (let i = 0; i < 2; i++) { const k = 1 + i * 1.8; this.bl.uniforms.p.value.set(this.px[0] * k, 0); this.pass(this.bl, this.a.texture, this.b); this.bl.uniforms.p.value.set(0, this.px[1] * k); this.pass(this.bl, this.b.texture, this.a); }
    this.fin.uniforms.b.value = this.a.texture; this.pass(this.fin, m.texture, null); r.shadowMap.autoUpdate = sh;
  }
}
export const QUALITY = { high: { px: 2.6, dpr: 2, msaa: 4, shadow: 2048, trees: 54, grass: 9000, parts: 1400, fx: 1, motes: 60, dof: 1, shells: 12, ao: 8, leaf: 900, shafts: 12 }, mid: { px: 1.5, dpr: 2, msaa: 4, shadow: 1536, trees: 30, grass: 3600, parts: 800, fx: .7, motes: 30, dof: 0, shells: 5, ao: 6, leaf: 420, shafts: 6 }, low: { px: 1, dpr: 1, msaa: 0, shadow: 1024, trees: 16, grass: 900, parts: 380, fx: .45, motes: 0, dof: 0, shells: 0, ao: 0, leaf: 160, shafts: 0 } };
export const PROPS = ['p_tree1', 'p_tree2', 'p_dtree', 'p_rock', 'p_pillar', 'p_wall', 'p_crystal', 'p_anr', 'p_and'];
export class Stage {
  constructor(canvas, quality) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.phone = matchMedia('(pointer:coarse)').matches;
    if (!quality) {
      const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
      this.software = info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
      quality = this.software ? 'low' : this.phone ? 'mid' : 'high';
    }
    this.q = { ...QUALITY[quality] }; this.quality = quality; setShells(this.q.shells);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0x24404c, .0135); this.cam = new THREE.PerspectiveCamera(32, 1, .3, 120); this.post = new Post(r, this.q); this.post.sharp = this.phone || quality === 'mid' ? .55 : 0; this.min = this.phone ? 25 : 19.5; this.low = this.phone ? .7 : .55; this.units = [null, null]; this.pets = [null, null]; this.dprK = 1; this.base = 1; this.shake = 0; this.cin = this.cinT = this.hs = 0; this.on = {}; this.mode = 'idle'; this.ct = { a: 0, d: 6, h: 1.4, y: 1.1, x: 0, z: 0 }; this.cc = { ...this.ct }; this.ang = 0; this.pad = { b: 0, r: 0, t: 0, l: 0 }; this.slow = 1; this.ft = 16;
  }
  async init(onStep) {
    if (this.software) this.dprK = this.low;
    const P = {}; await Promise.all([loadTextures(BASE, onStep, 8), ...PROPS.map(n => loadModel(BASE, n).then(m => { P[n] = m; onStep?.(); }))]);
    const s = this.scene, pm = new THREE.PMREMGenerator(this.r), es = new THREE.Scene(); es.add(skyMesh()); const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2).translate(0, -.8, -15), new THREE.MeshBasicMaterial({ color: 0x26371a })), f2 = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2).translate(0, -.8, 15), new THREE.MeshBasicMaterial({ color: 0x2a1512 })), key = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.2, 4.8) })); key.position.copy(SUN).multiplyScalar(26); es.add(fl, f2, key); s.environment = pm.fromScene(es, .02, .1, 100).texture; s.environmentIntensity = 1.25; s.add(skyMesh());
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d2, 3.7); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.q.shadow); const c = sun.shadow.camera; c.left = c.bottom = -5.2; c.right = c.top = 5.2; c.near = 1; c.far = 40; sun.shadow.bias = -.0010; sun.shadow.normalBias = .006; sun.shadow.radius = this.q.shadow / 1024 * 1.35; s.add(sun, sun.target); const rim = this.rim = new THREE.DirectionalLight(0x7fd8ff, 1.5); rim.position.set(7, 5, -6); s.add(rim); const rd = new THREE.DirectionalLight(0xff9464, .55); rd.position.set(6, 4, 8); s.add(rd);
    this.arena = new Arena(s, P, this.q); this.fx = new FX(s, this.arena, this.q); this.resize();
  }
  resize() { // холст — по экрану; число точек ограничено, чтобы большие мониторы не тормозили
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), d = Math.min(devicePixelRatio || 1, this.q.dpr, Math.max(1, Math.sqrt(this.q.px * 1e6 / (w * h)))); if (this.cw !== w || this.ch !== h || this.cd !== d) { this.cw = w; this.ch = h; this.cd = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); } this.post.k = Math.max(Math.min(this.low, this.dprK), this.dprK * this.base); this.post.size(Math.max(4, w * d | 0), Math.max(4, h * d | 0)); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // в бою сцена рисуется в 80% точек по стороне (на простой графике 90%) и доводится резкостью; в меню — полностью
  mul(k) { if (this.base === k) return; this.base = k; this.was = null; this.sl = this.ok = 0; this.resize(); }
  async unit(i, id, style, beast) {
    const key = i + ':' + id, tk = this['tk' + i] = {}; if (this.units[i]?.key === key && !this.units[i].dead && !this.units[i].win) return this.units[i]; const m = await loadModel(BASE, id); if (this['tk' + i] !== tk) return this.units[i]; this.clear(i); const u = beast ? new Beast(m, this.scene, id) : new Human(m, this.scene, id, style); u.key = key; u.sw = 0; u.bx = u.bz = 0; u.off = u.rec = u.rq2 = u.lung = 0; this.units[i] = u; return u;
  }
  // подготовка до первого боя: собрать все шейдеры
  async warm() {
    const { scene: s, fx, r, cam } = this, had = new Set(s.children), nt = fx.things.length, ks = ['skin', 'leather', 'metal', 'mail', 'bronze', 'cloth', 'hair', 'wood', 'eye', 'bone', 'crystal', 'glow'], u = this.units[0], G = u?.model.geos[0]?.L; fx.rehearse(); const tmp = s.children.filter(o => !had.has(o)), g = new THREE.Group(); g.visible = true; s.add(g);
    if (G) for (const k of ks) { const m = new THREE.SkinnedMesh(G, material(k, u.uni, null, !u.model.ds)); if (k !== 'skin' && k !== 'eye' && k !== 'glow') m.material.side = THREE.DoubleSide; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.position.y = -40; m.bind(u.skel, new THREE.Matrix4()); g.add(m); }
    let P; r.setRenderTarget(this.post.main); try { P = r.compileAsync(s, cam); } catch { } r.setRenderTarget(null);
    fx.things.splice(nt); fx.links.clear(); fx.glow.list.length = fx.soft.list.length = 0; for (const o of tmp) s.remove(o); const cape = new Cape(g, { a: [0, 0, 0], b: [0, 0, 0], w: .6, len: 1 }); this.kept = g.children.map(m => m.material);
    await P; r.setRenderTarget(this.post.main); r.render(s, cam); r.setRenderTarget(null); s.remove(g); cape.G.dispose();
  }
  clear(i) { this.units[i]?.dispose(); this.units[i] = null; this.pets[i]?.dispose(); this.pets[i] = null; }
  place(i, x, z, yaw) { const u = this.units[i]; if (!u) return; u.pos.set(x, 0, z); u.bx = x; u.bz = z; u.off = u.rec = u.rq2 = u.lung = 0; u.yaw = yaw; u.rq.setFromAxisAngle(Y, yaw); u.vel.set(0, 0, 0); if (u.cape) u.cape.init = false; }
  // --- показ бойца (выбор героя, подготовка)
  show(mode) { this.fx?.dropLinks(); if (this.mode !== mode && (this.mode === 'fight' || !this.mode)) this.snap = true; this.mode = mode; this.fight = null; this.mul(1); this.clear(1); this.pets.forEach((p, i) => { p?.dispose(); this.pets[i] = null; }); if (this.units[0]) { const u = this.units[0]; u.lod(this.quality === 'low' || Rig.lite && !this.phone ? 1 : 0); clearStatus(u); u.dead = 0; u.win = 0; u.act = null; u.stun = 0; u.calm = true; u.uni.uBlood.value = 0; } this.place(0, 0, 0, -.62); this.arena.mood = .12; }
  // --- бой
  async prepareDuel(fight) {
    const ids = fight.f.map(f => f.base.beast || f.base.id);
    if (fight.f.some(f => f.wolf)) ids.push('wolf');
    const models = await Promise.all(ids.map(id => loadModel(BASE, id)));
    // Пока бой не выбран, его бойцы и плащи не участвуют в отрисовке.
    const root = new THREE.Group();
    const units = fight.f.map(({ base }, i) => {
      const u = base.beast ? new Beast(models[i], root, ids[i]) : new Human(models[i], root, ids[i], base.style);
      u.key = i + ':' + ids[i];
      u.sw = u.off = u.rec = u.rq2 = u.lung = 0;
      u.lod(1);
      return u;
    });
    const pets = fight.f.map(f => f.wolf ? new Beast(models[2], root, 'wolf') : null);
    try { await this.ready(root); } catch { /* Первый кадр скомпилирует материалы без прогрева. */ }
    return { root, units, pets };
  }
  releaseDuel(view) {
    if (!view || view === this.activeDuel) return;
    for (const u of [...view.units, ...view.pets]) u?.dispose();
  }
  finishDuels() {
    if (!this.activeDuel) return;
    const { root } = this.activeDuel;
    if (root.children.length) this.scene.add(...root.children.slice());
    root.removeFromParent();
    this.activeDuel = null;
  }
  begin(fight, view = { root: new THREE.Group(), units: [], pets: [] }) {
    if (this.activeDuel) this.activeDuel.root.removeFromParent();
    else {
      this.tk0 = this.tk1 = null;
      this.clear(0); this.clear(1);
      this.acc = 0;
    }
    this.activeDuel = view;
    this.scene.add(view.root);
    this.units = view.units;
    this.pets = view.pets;
    this.snap = true; this.ang = 0; this.phi = 0; this.pr = 0; this.pT = 1.5; this.cin = 0; this.cinT = 0; this.cinAt = -9;
    this.hs = 0; this.thr = 0; this.fx.dropLinks();
    for (const u of this.units) {
      clearStatus(u);
      u.iceT = u.stoneT = u.downV = u.whirl = u.stun = u.spin = 0;
      u.act = u.tw = u.jump = null; u.pos.y = 0; u.dead = 0; u.win = 0; u.calm = false;
    }
    this.fight = fight; this.mode = 'fight'; this.mul(this.quality === 'low' ? .9 : .8); this.over = 0; this.slow = 1; this.shots = [];
    const [a, b] = fight.f;
    this.place(0, a.x, a.y, 0); this.place(1, b.x, b.y, Math.PI);
    this.arena.mood = .45; this.arena.cheer(.6);
    this.prev = fight.f.map(f => [f.x, f.y]); this.now = fight.f.map(f => [f.x, f.y]);
    this.pets.forEach((p, i) => {
      if (!p) return;
      const w = fight.f[i].wolf;
      p.pos.set(w.x, 0, w.y); p.yaw = i ? Math.PI : 0; p.lod(1);
    });
    this.ang = this.cc.a = 1.35; this.cc.d = 11;
  }
  center(i, y = 1.25) { const u = this.units[i]; if (!u) return new V(); if (u instanceof Human) return u.world('chest', new V(), new V(0, y - 1.32, .06)); return u.world('chest', new V(), new V(0, .05, .1)); }
  play(evs) { for (const e of evs) this.event(e); }
  head(i, up = .42) { const u = this.units[i]; return u ? u.world('head', new V(), new V(0, up, 0)) : new V(); }
  event(e) {
    const { fx, arena, units: U } = this, u = U[e.who], v = U[e.on ?? 1 - e.who], on = this.on; if (!u) return; const F = this.fight?.f, me = F?.[e.who]?.base, H = hue(u.id), ranged = me?.shot;
    const dir = () => { const d = v.pos.clone().sub(u.pos); d.y = 0; return d.normalize(); };
    switch (e.t) {
      case 'swing': { u.swing(e, u.sw++); if (!ranged) u.lung = { t: -e.hits[0] + .13, d: .16 + (e.hits.at(-1) - e.hits[0]), k: e.ult ? .55 : .34 }; const st = me.style; if (ranged && (!e.ult || ranged === 'arrow')) { const dist = Math.hypot(F[0].x - F[1].x, F[0].y - F[1].y); for (const h of e.hits) { const tm = Math.min(.30, dist / 20, Math.max(.06, h - .06)); this.shots.push([this.fight.time + h - tm, e.who, ranged, tm]); } }
        on.sound?.(e.ult ? 'ult' : 'whoosh', st); if (e.ult) { const c = u.pos; fx.ground('rune', c.x, c.z, 1.75, H, .95, 1.3, () => u.pos); fx.puff(new V(c.x, .5, c.z), 7, H, .45, { up: 2.4, s: 1.3 }); fx.flash(new V(c.x, 1.2, c.z), H[1], 16); u.pw = 1.3; arena.cheer(.3); if ((this.speed || 1) === 1 && !this.reduce && this.fight.time - this.cinAt > 3.5) { this.cinAt = this.fight.time; this.cinT = .62; this.cinW = e.who; this.slow = .34; } if (e.who === 1 && on.threat?.(e)) this.thr = .8; on.ult?.(e.who); } break; }
      case 'hit': { const d = dir(), p = this.center(e.on, 1.15 + Math.random() * .3); p.addScaledVector(d, -.16); const st = me.style, spin = e.src === 'spin', k = e.crit ? 1.25 : e.heavy || e.src === 'ult' ? 1 : .5;
        if (e.block) { fx.impact(p.addScaledVector(d, -.2), -d.x, -d.z, HUE.golem, .5); fx.sparks(p, 10, -d.x, -d.z); v.block(); v.hit(.25); on.sound?.('block'); }
        else { fx.impact(p, d.x, d.z, H, spin ? .45 : k, ranged ? null : Math.random() * 6.28); if (!spin || Math.random() < .4) fx.gore(p, d.x, d.z, k * .7); if (['valdemar', 'moloch', 'hagor', 'golem'].includes(v.id) && Math.random() < .5) fx.sparks(p, 5, -d.x, -d.z); v.hit(spin ? .35 : k * (st === 'great' || st === 'axe' || st === 'butcher' ? 1.4 : 1)); v.flash = e.crit ? .45 : .24; if (!spin) v.rec = Math.min(.5, (v.rec || 0) + (k >= 1 ? .30 : .10)); if (k >= 1 && !spin) this.hs = e.crit ? .07 : .05; on.sound?.(e.crit ? 'crit' : 'hit', st); if (ranged === 'ice') fx.shards(p, 5, [.6, 1, 1.3], 2); }
        if (e.crit) fx.ground('shock', v.pos.x, v.pos.z, 1.5, H, .4); if (k >= 1) { this.shake = Math.min(1, this.shake + (e.crit ? .55 : .35)); arena.cheer(.12); fx.dust(v.pos.x, v.pos.z, 4); } break; }
      case 'dodge': v.dodge(); fx.puff(this.center(e.on, 1), 5, hue(v.id), .25, { s: 1.4 }); fx.dust(v.pos.x, v.pos.z, 5); on.sound?.('dodge'); on.word?.(e.on, tr('мимо', 'dodge')); break;
      case 'miss': fx.dust(v.pos.x, v.pos.z, 3); on.sound?.('dodge'); on.word?.(e.on, tr('промах', 'miss')); break;
      case 'dmg': on.number?.(e); if (e.src === 'ult') this.ultHit(e, u, v, H, dir()); else if (e.src === 'static') fx.burst(this.center(e.on, 1.3), 4, H, 2.4); break;
      case 'bolt': { const h = u.id === 'torvin' ? H : HUE.torvin; fx.bolt(this.center(e.on, 1.6), h); v.hit(.7); v.flash = .5; this.shake = Math.min(1, this.shake + .3); on.sound?.('thunder'); break; }
      case 'stun': u.stun = e.d; if (e.kind === 'ice') { u.iceT = e.d; fx.ice(() => u.pos, e.d); on.sound?.('ice'); on.word?.(e.who, tr('заморожен', 'frozen')); } else if (e.kind === 'stone') { u.stoneT = e.d; fx.burst(this.center(e.who), 16, HUE.selis, 2); on.sound?.('stone'); on.word?.(e.who, tr('окаменел', 'petrified')); } else { fx.mark(() => this.head(e.who, .40), e.d, HUE.torvin, 'stun'); on.word?.(e.who, tr('оглушён', 'stunned')); } break;
      case 'silence': fx.mark(() => this.head(e.who, .52), e.d, HUE.moloch, 'silence'); fx.ground('shock', u.pos.x, u.pos.z, 1.6, HUE.moloch, .5); on.word?.(e.who, tr('немота', 'silenced')); on.sound?.('dark'); break;
      case 'order': { const C = e.k === 'guard' ? HUE.golem : e.k === 'fury' ? HUE.rakhan : HUE.torvin; this.thr = 0; if (e.k === 'guard') { u.block(); fx.ground('rune', u.pos.x, u.pos.z, 1.5, C, .9, 1.2, () => u.pos); fx.glint(this.center(e.who, 1.4), C, .8, .25); } else { fx.pillar(() => u.pos, .8, C, .75, 6); fx.ground('shock', u.pos.x, u.pos.z, 2.2, C, .5); u.pw = 1.5; if (e.k === 'fury') { for (let i = 0; i < 8; i++) fx.flames(new V(u.pos.x, .2 + i * .24, u.pos.z), 2, .4, 1.6, C); this.shake = Math.max(this.shake, .4); } } on.sound?.(e.k); on.order?.(e); break; }
      case 'parry': { const d = dir(), p = this.center(e.who, 1.35).addScaledVector(d, .5); this.thr = 0; this.cinT = 0; this.hs = .16; this.shake = 1; this.slow = .4; v.interrupt?.(); v.rec = .7; v.hit(1.4); fx.impact(p, d.x, d.z, HUE.golem, 1.6); fx.sparks(p, 26, d.x, d.z); fx.glint(p, HUE.torvin, 1.8, .3); fx.ground('shock', u.pos.x, u.pos.z, 3.2, HUE.golem, .6); arena.cheer(1); on.sound?.('parry'); on.parry?.(e); break; }
      case 'interrupt': u.interrupt(); break;
      case 'blink': { const a = new V(e.x0 ?? u.pos.x, 1, e.y0 ?? u.pos.z); fx.puff(new V(u.pos.x, 1, u.pos.z), 14, H, .4, { s: 1.6, al: .8 }); fx.ground('toxic', u.pos.x, u.pos.z, 1.3, H, .8); u.blinkT = .22; on.word?.(e.who, tr('из тени', 'from the shadows')); on.sound?.('dark'); break; }
      case 'hook': { u.gesture?.('throw'); fx.hook(() => u.along('L', .2), () => this.center(e.on, 1.1), .22, .32); on.sound?.('chain'); v.hookT = .24; this.shake = Math.min(1, this.shake + .25); break; }
      case 'leap': u.jump = { t: 0, d: e.d, h: 1.05 }; fx.dust(u.pos.x, u.pos.z, 8, 1.2); fx.ground('shock', u.pos.x, u.pos.z, 1.5, H, .4); fx.puff(new V(u.pos.x, .6, u.pos.z), 6, H, .3); on.sound?.('dodge'); break;
      case 'revive': { u.die(); u.downV = e.d; u.stun = 0; this.shake = .8; fx.pillar(() => u.pos, e.d + .5, H, 1.0, 9); fx.ground('crack', u.pos.x, u.pos.z, 2.4, H, e.d + .4); on.word?.(e.who, tr('восстаёт', 'reviving')); on.sound?.('revive'); this.slow = .55; arena.cheer(.8); break; }
      case 'soul': { const a = this.center(1 - e.who, 1.2); if (fx.q.fx > .5) fx.shot(a, this.center(e.who, 1.3), 'soul', H, .45); break; }
      case 'bite': this.pets[e.who]?.swing({ hits: [.18], dur: .5 }, 0); v.hit(.4); { const d = dir(), p = this.center(e.on, .85); fx.impact(p, d.x, d.z, HUE.wolf, .4, Math.random() * 6); fx.gore(p, d.x, d.z, .4); } on.sound?.('bite'); break;
      case 'heal': fx.burst(this.center(e.who, .7), 6, HUE.liel, .7, { g: 0, up: 1.6, l: 2 }); fx.puff(this.center(e.who, .9), 2, HUE.liel, .25, { al: .22, up: 2 }); break;
      case 'fx': this.named(e, u, v, H); break;
      case 'death': { u.die(); u.stun = 0; u.iceT = 0; const w = U[1 - e.who]; this.over = 1e-3; this.slow = .28; this.shake = 1; arena.cheer(1); arena.mood = .9; const c = this.center(e.who, 1); fx.glint(c, hue(w?.id), 1.6, .3); fx.ground('shock', u.pos.x, u.pos.z, 3, hue(w?.id), .7); on.sound?.('death'); setTimeout(() => { if (this.units[1 - e.who] === w && w && !w.dead) w.win = 1e-3; }, 1500); setTimeout(() => { if (u === this.units[e.who]) { fx.dust(u.pos.x, u.pos.z, 14, 1.4); fx.puff(new V(u.pos.x, .4, u.pos.z), 10, H, .4, { up: 3, l: 2 }); if (fx.blood) for (let i = 0; i < 5; i++) arena.dab(u.pos.x + (Math.random() - .5) * .5, u.pos.z + (Math.random() - .5) * .5, .12 + Math.random() * .2, 'r', .5); } }, 1700); break; }
    }
  }
  // коронные приёмы: у каждого героя свой рисунок удара
  ultHit(e, u, v, H, d) {
    const { fx, arena } = this, p = this.center(e.on), x = v.pos.x, z = v.pos.z; v.flash = .5; arena.cheer(.2);
    const slam = (r = 2.6) => { this.shake = 1; this.hs = .11; v.rec = .6; fx.ground('crack', x, z, r, H, 1.3, 1.3); fx.ground('shock', x, z, r * 1.25, H, .55, 1.3); fx.dust(x, z, 18, 1.8); fx.grit(new V(x, .1, z), 26); fx.impact(p, d.x, d.z, H, 1.7, 1.5); arena.dab(x, z, .8, 'g', .55); v.hit(1.7); this.on.sound?.('heavy'); };
    switch (u.id) {
      case 'gortak': fx.gore(p, d.x, d.z, 1.1); fx.impact(p, d.x, d.z, H, .8, Math.random() * 6); this.shake = Math.max(this.shake, .5); v.hit(.9); this.on.sound?.('bite'); break;
      case 'ren': case 'liel': break;
      case 'lucius': fx.impact(p, d.x, d.z, H, 1.4); this.shake = 1; this.hs = .09; v.hit(1.4); fx.ground('crack', x, z, 2, H, 1); fx.ground('shock', x, z, 3, H, .5); break;
      case 'saira': fx.impact(p, d.x, d.z, H, 1.7, 1.5); fx.gore(p, d.x, d.z, 1.6); this.shake = 1; this.hs = .12; v.rec = .6; v.hit(1.7); this.on.sound?.('heavy'); break;
      case 'aurelia': for (let i = 0; i < 6; i++) fx.flames(new V(x, .2 + i * .4, z), 2, .3, 1.8, H); fx.ground('shock', x, z, 1.8, H, .35); v.hit(.6); this.shake = Math.max(this.shake, .4); break;
      case 'morok': this.shake = 1; this.hs = .12; v.rec = .6; fx.slash(p, d.x, d.z, H, 1.7, .7); fx.slash(p, d.x, d.z, H, 1.7, -.7); fx.gore(p, d.x, d.z, 1.7); fx.puff(p, 10, H, .4, { s: 1.6 }); v.hit(1.6); this.on.sound?.('heavy'); break;
      case 'eira': fx.shards(p, 4, [.6, 1, 1.3], 2.4); v.hit(.4); this.shake = Math.max(this.shake, .25); break;
      case 'torvin': break; case 'azkar': this.shake = 1; fx.impact(p, d.x, d.z, H, 1.6); v.hit(1.5); this.on.sound?.('heavy'); break;
      case 'moloch': if (e.type === 'magic') { for (let i = 0; i < 10; i++) fx.flames(new V(x, .2 + i * .28, z), 3, .4, 1.8, H); break; } slam(2.7); fx.pillar(() => v.pos, .55, H, .7, 5); break;
      case 'valdemar': slam(2.5); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; fx.puff(new V(x + Math.sin(a) * 1.2, .3, z + Math.cos(a) * 1.2), 2, H, .12, { up: 4, s: 1.2 }); } break;
      default: slam(u.id === 'rakhan' || u.id === 'golem' ? 3.2 : 2.4); fx.gore(p, d.x, d.z, 1.2);
    }
  }
  named(e, u, v, H) {
    const { fx, arena } = this, p = this.center(e.on), s = this.on.sound, x = v.pos.x, z = v.pos.z, me = u.pos; switch (e.name) {
      case 'eat': u.gesture?.('throw'); fx.ground('toxic', x, z, 1.8, H, 1.5, 1, () => v.pos); break;
      case 'helix': u.twirl?.(.36, 1); fx.ground('shock', me.x, me.z, 2.4, H, .38, 1.3); for (let i = 0; i < 3; i++) fx.slash(new V(me.x, .9 + i * .15, me.z), 0, 0, H, 1.5, i * 2.1); fx.dust(me.x, me.z, 8, 1.4); this.shake = Math.min(1, this.shake + .25); s?.('whoosh', 'axe'); break;
      case 'execute': this.on.word?.(e.on, tr('казнь', 'execution')); this.slow = .3; fx.pillar(() => v.pos, .8, H, .8, 8); fx.gore(p, 0, 0, 2); s?.('crit'); break;
      case 'storm': u.whirl = e.d; fx.tornado(() => u.pos, e.d, H); fx.ground('rune', me.x, me.z, 1.9, H, e.d, .5, () => u.pos); s?.('storm'); break;
      case 'freeze': fx.impact(p, 0, 0, H, 1.4); this.shake = Math.min(1, this.shake + .4); arena.dab(x, z, 1.1, 'b', .7); break;
      case 'blizzard': fx.blizzard(() => v.pos, e.d + .5); s?.('ice'); break;
      case 'leap': fx.ground('rune', x, z, 1.4, H, .9); break;
      case 'sky': fx.pillar(() => v.pos, .7, H, .9, 11); fx.bolt(p, H, 1); setTimeout(() => fx.arc(new V(x + 1.5, 9, z - 1), p, H, { n: 20, w: .045, j: .4, life: .35 }), 90); break;
      case 'requiem': fx.requiem(me.clone(), e.n || 0, H); u.uni.uPow.value = 2.5; s?.('requiem'); break;
      case 'grave': { const d = v.pos.clone().sub(me), N = 7; for (let i = 1; i <= N; i++) fx.later(i * .02, () => { const q = me.clone().addScaledVector(d, i / N); fx.puff(new V(q.x, .3, q.z), 3, H, .15, { up: 3, s: 1.3 }); fx.ground('crack', q.x, q.z, .8, H, .8); }); fx.pillar(() => v.pos, .9, H, .75, 6); s?.('revive'); break; }
      case 'gaze': fx.gaze(() => this.head(e.who, .12), () => this.center(e.on, 1.3), H); fx.ground('rune', x, z, 1.7, H, 1.1); s?.('stone'); break;
      case 'legion': u.lung = { t: 0, d: .16, k: .7 }; fx.dust(me.x, me.z, 14, 1.6); fx.ground('rune', x, z, 2.1, H, 1); s?.('horn'); break;
      case 'hush': fx.ground('toxic', x, z, 1.9, H, 1.3, 1, () => v.pos); this.slow = .4; s?.('dark'); break;
      case 'conduct': fx.arc(this.center(e.who, 1.4), p, H, { n: 14, w: .035, j: .3, life: .25 }); fx.impact(p, 0, 0, H, .9); fx.burst(p, 10, H, 2.4); v.hit(.6); s?.('zap'); break;
      case 'thunder': for (let i = 0; i < 4; i++) setTimeout(() => fx.bolt(new V(x + (Math.random() - .5) * 1.6, 1.4, z + (Math.random() - .5) * 1.6), H, 1), i * 70); fx.pillar(() => v.pos, .8, H, .8, 10); s?.('thunder'); break;
      case 'falcon': { const a = new V(me.x + (Math.random() - .5) * 3, 5.2, me.z + (Math.random() - .5) * 3); fx.shot(a, p, 'fire', H, .16, 1); fx.slash(p, 0, 0, H, 1.1, 1); fx.slash(p, 0, 0, H, 1.1, 2); fx.gore(p, 0, 0, .7); v.hit(.6); this.shake = Math.min(1, this.shake + .25); s?.('dodge'); s?.('bite'); break; }
      case 'truearrow': fx.arc(u.along('L', 0).clone(), p, H, { n: 4, w: .07, j: .02, life: .4 }); fx.glint(p, H, 1.8, .3); s?.('bow'); break;
      case 'ashmark': fx.impact(p, 0, 0, H, 1.2); fx.flames(p, 14, .4, 2, H); fx.ground('shock', x, z, 1.7, H, .4); fx.flash(p, 0xff8036, 20); v.hit(.7); s?.('fire'); break;
      case 'phoenix': for (let i = 0; i < 22; i++) { const t = (i / 21 - .5) * 2, w = Math.abs(t); fx.flames(new V(me.x + Math.cos(u.yaw || 0) * t * 1.7, 1.25 + Math.sin(w * 2.6) * .9, me.z - Math.sin(u.yaw || 0) * t * 1.7), 3, .12, 1.5, H); } fx.pillar(() => u.pos, .8, H, .8, 7); fx.ground('rune', me.x, me.z, 1.9, H, 1.2, 1, () => u.pos); this.on.word?.(e.who, tr('феникс', 'phoenix')); s?.('revive'); break;
      case 'sunray': fx.pillar(() => v.pos, e.d + .5, H, 1, 12); fx.ground('rune', x, z, 2, H, e.d + .6, 1, () => v.pos); s?.('fire'); break;
      case 'shed': fx.burst(this.center(e.who), 26, H, 3); fx.ground('shock', me.x, me.z, 2, H, .5); s?.('shield'); break;
      case 'brand': fx.ground('rune', x, z, 2.2, H, 1.2, 1.2); s?.('fire'); break;
      case 'ring': case 'pyre': { const h = HUE.moloch; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = e.name === 'ring' ? .95 : .3; fx.flames(new V(x + Math.sin(a) * r, .15 + (e.name === 'pyre' ? i * .11 : 0), z + Math.cos(a) * r), 3, .15, 1.4); } fx.ground('crack', x, z, 1.7, h, .9); fx.flash(p, 0xff8036, 26); arena.dab(x, z, .7, 'g', .5); s?.('fire'); break; }
      case 'net': fx.net(this.center(e.who, 1.5), () => v.pos); s?.('net'); break; case 'asp': fx.ground('toxic', x, z, 1.7, HUE.selis, 1.3, 1, () => v.pos); fx.puff(p, 9, HUE.liel, .3, { s: 1.4 }); s?.('poison'); break; case 'open': fx.gore(p, 0, 0, 1.5); fx.slash(p, 0, 0, HUE.hagor, 1.2, 1); fx.slash(p, 0, 0, HUE.hagor, 1.2, 2.6); s?.('crit'); break; case 'sand': { const h = this.center(e.on, 1.65); fx.mist(h, 12, [.34, .28, .40], .5); fx.puff(h, 6, HUE.azkar, .2); s?.('net'); break; }
      case 'bash': fx.impact(p, 0, 0, HUE.torvin, .9); v.hit(.9); u.interrupt?.(); s?.('block'); break; case 'shield': case 'laststand': u.block(); fx.ground('shock', me.x, me.z, e.name === 'shield' ? 1.4 : 3, HUE.torvin, .5); s?.(e.name === 'shield' ? 'shield' : 'horn'); if (e.name === 'laststand') { this.shake = 1; fx.pillar(() => u.pos, .9, HUE.torvin, .8, 6); arena.cheer(.8); this.on.word?.(e.who, tr('устоял', 'withstood')); } break; case 'blades': fx.gore(p, .5, 0, .6); fx.slash(p, 0, 0, HUE.liel, 1, Math.random() * 6); break;
    }
  }
  // живое свечение героя: огонь на клинке, иней на посохе, искры, тени
  ambient(u, dt) {
    if (!u.S || u.dead) return; const { fx } = this, H = hue(u.id), q = fx.q.fx, a = this.am ??= new V(), P = n => Math.random() < dt * n * q;
    switch (u.id) {
      case 'moloch': if (P(26)) fx.flames(u.along('R', .25 + Math.random() * .95, 0, a), 1, .03, .7, H); if (P(5)) fx.glow.add({ k: 2, x: u.pos.x + (Math.random() - .5), y: .1, z: u.pos.z + (Math.random() - .5), vx: 0, vy: 1.2 + Math.random(), vz: 0, life: 1, r: .012, st: .012, al: 1, c: H[0] }); break;
      case 'eira': if (P(16)) { u.along(Math.random() < .5 ? 'L' : 'R', 0, .08, a); fx.puff(a, 1, H, .06, { v: .2, s: .6, al: .3 }); if (Math.random() < .5) fx.soft.add({ k: 3, x: a.x, y: a.y, z: a.z, vx: (Math.random() - .5) * .4, vy: 0, vz: (Math.random() - .5) * .4, g: -.8, life: 1.1, r: .012, al: .9, c: [.8, 1.2, 1.4] }); } break;
      case 'torvin': if (P(5)) fx.arc(u.along('L', 0, .08, a).clone(), u.along('R', 0, .08, new V()), H, { n: 9, j: .10, w: .010, life: .13 }); if (P(16)) fx.burst(u.along(Math.random() < .5 ? 'L' : 'R', 0, .08, a), 1, H, 1.1); break;
      case 'azkar': if (P(20)) { a.set(u.pos.x + (Math.random() - .5) * .7, .1 + Math.random() * .6, u.pos.z + (Math.random() - .5) * .7); fx.soft.add({ k: 0, x: a.x, y: a.y, z: a.z, vx: 0, vy: .35, vz: 0, life: 1.1, r: .16, grow: 1, al: .30, c: [.05, .012, .018] }); } if (P(16)) fx.flames(u.along(Math.random() < .5 ? 'L' : 'R', 0, .08, a), 1, .04, .5, H); break;
      case 'valdemar': if (P(14)) { u.along('R', .3 + Math.random() * .8, 0, a); fx.puff(a, 1, H, .02, { v: .1, s: .5, al: .35, up: 1 }); } break;
      case 'ren': if (P(12)) fx.burst(u.along('R', .3 + Math.random() * .9, 0, a), 1, H, .3, { g: .5, up: .3 }); break;
      case 'liel': if (P(7)) fx.burst(u.along('L', (Math.random() - .5) * 1.5, 0, a), 1, H, .25, { g: 0, up: .2, l: 2 }); break;
      case 'selis': if (P(5)) { u.along(Math.random() < .5 ? 'L' : 'R', .5, 0, a); fx.glow.add({ k: 2, x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0, g: -5, life: .5, r: .013, st: .02, al: 1, c: H[1] }); } break;
      case 'cassius': if (P(6)) fx.flames(u.along('R', .3 + Math.random() * .5, 0, a), 1, .03, .5, H); break;
      case 'morok': if (P(9)) { u.along(Math.random() < .5 ? 'L' : 'R', .45, 0, a); fx.puff(a, 1, H, .05, { v: .2, s: .5, al: .35 }); } break;
      case 'lucius': if (P(6)) fx.arc(u.along('L', 0, .08, a).clone(), u.along('R', 0, .08, new V()), H, { n: 9, j: .12, w: .010, life: .13 }); if (P(14)) fx.burst(u.along(Math.random() < .5 ? 'L' : 'R', 0, .08, a), 1, H, 1.0); break;
      case 'saira': if (P(5)) fx.burst(u.along('L', (Math.random() - .5) * 1.5, 0, a), 1, H, .25, { g: 0, up: .2, l: 2 }); break;
      case 'aurelia': if (P(26)) fx.flames(u.along(Math.random() < .5 ? 'L' : 'R', 0, .08, a), 1, .04, .7, H); break;
      case 'golem': if (P(8)) fx.puff(this.am.set(u.pos.x, 1.7, u.pos.z), 1, H, .5, { al: .2 }); break; case 'rakhan': if (P(14)) fx.flames(a.set(u.pos.x + (Math.random() - .5), .2 + Math.random() * 2, u.pos.z + (Math.random() - .5)), 1, .1, .6, H); break;
    }
  }
  // вид состояний: лёд, камень, яд, ожог, щиты
  status(i, dt) {
    const u = this.units[i], f = this.fight.f[i], n = u.uni, { fx } = this, k = Math.min(1, dt * 12), to = (x, v) => { x.value += (v - x.value) * k; }; if (u.iceT > 0) u.iceT -= dt; if (u.stoneT > 0) u.stoneT -= dt; to(n.uIce, u.iceT > 0 ? .75 : f.chillS > 0 ? Math.min(.3, f.chillS * .07) : 0);
    const st = u.stoneT > 0, ps = !st && f.poisonS > 1; if (st) n.uTintC.value.setRGB(.62, .62, .58); else if (ps) n.uTintC.value.setRGB(.25, 1.0, .45); to(n.uTintK, st ? .94 : ps ? Math.min(.32, f.poisonS * .012) : 0); to(n.uBurnE, f.burnS > 1 ? Math.min(1, f.burnS * .08) : 0); if (u.downV > 0) { u.downV -= dt; n.uGhost.value = .8; n.uTintC.value.setRGB(...hue(u.id)[1]); if (u.downV <= .5 && u.dead) { u.keep(); u.fade = 0; u.dead = 0; } } else to(n.uGhost, 0);
    u.pw = (u.pw || 0) * Math.exp(-dt * 1.6); n.uPow.value += (u.pw - n.uPow.value) * Math.min(1, dt * 14); if (f.aura && !u.dead) { const H = hue(u.id), T = this.arena.t; n.uPow.value = Math.max(n.uPow.value, .38 + .16 * Math.sin(T * 3.1)); if (Math.random() < dt * 22 * fx.q.fx) { const a = Math.random() * 6.283, r = .35 + Math.random() * .4; fx.glow.add({ k: 2, x: u.pos.x + Math.sin(a) * r, y: .05, z: u.pos.z + Math.cos(a) * r, vx: Math.cos(a) * .5, vy: 1.1 + Math.random() * 1.2, vz: -Math.sin(a) * .5, life: 1.1, r: .016, st: .02, al: 1, c: H[1] }); } if ((u.awT = (u.awT || 0) - dt) < 0) { u.awT = 2.2; fx.ground('rune', u.pos.x, u.pos.z, 1.15, H, 2.6, .45, () => u.pos); } } u.grow = 1 + (u.id === 'gortak' ? (f.stack || 0) * .0035 : 0); const h = (u.sc || 1) * (u instanceof Beast ? .7 : 1);
    const m = f.max || 1; if (!this.over) { fx.bubble('s' + i, u.pos, f.shieldS > 1 ? .3 + f.shieldS / m * 3 : 0, HUE.torvin, false, 1.08 * h, .95 * h); fx.bubble('w' + i, u.pos, f.wardS > 1 ? .3 + f.wardS / m : 0, HUE.selis, true, 1.04 * h, .86 * h); } else { fx.bubble('s' + i, u.pos, 0, HUE.torvin); fx.bubble('w' + i, u.pos, 0, HUE.selis, true); }
    if (u.id === 'azkar' && f.stack && !u.dead) { const N = Math.min(7, Math.ceil(f.stack / 3)), H = hue('azkar'); for (let j = 0; j < N; j++) { const a = this.arena.t * 1.7 + j / N * 6.283, y = 1.5 + .35 * Math.sin(this.arena.t * 2 + j * 2); fx.glow.add({ k: 2, x: u.pos.x + Math.sin(a) * .85, y, z: u.pos.z + Math.cos(a) * .85, vx: 0, vy: 0, vz: 0, life: .09, r: .075, al: 1, c: H[0] }); } }
  }
  update(raw) {
    const dt = Math.min(raw, .05), { units: U, fx } = this; this.slow += (1 - this.slow) * Math.min(1, dt * (this.over ? .55 : 3)); if (this.thr > 0) { this.thr -= dt; this.slow = Math.min(this.slow, .3 / (this.speed || 1)); } let sd = dt * this.slow; const F = this.fight; if (this.hs > 0) { this.hs -= dt; if ((this.speed || 1) === 1) sd *= .06; } this.cinT -= dt; this.cin += ((this.cinT > 0 && this.mode === 'fight' ? 1 : 0) - this.cin) * Math.min(1, dt * (this.cinT > 0 ? 9 : 5)); this.post.fin.uniforms.cin.value = this.cin;
    if (this.mode === 'fight' && F) {
      const sp = this.over ? 1 : this.speed || 1; sd *= sp; this.acc += sd; let guard = 0;
      while (this.acc >= .05 && guard++ < 12) {
        this.acc -= .05; this.prev = this.now;
        if (!F.over) F.step();
        const ev = F.ev; F.ev = [];
        this.now = F.f.map(f => [f.x, f.y]);
        if (U.length) this.play(ev);
        else if (F.over && !this.over) this.over = .001;
      }
      this.shots = this.shots.filter(([t, who, kind, tm]) => { if (F.over) return false; if (F.time < t) return true; const u = U[who], a = kind === 'ice' ? u.along('R', 1.05) : kind === 'arrow' ? u.along('L', 0) : u.along(u.sw % 2 ? 'R' : 'L', 0, .1); if (F.f[who].swing) { fx.shot(a, this.center(1 - who, 1.3), kind, hue(u.id), tm / sp + .02); this.on.sound?.({ ice: 'ice2', arrow: 'bow', spark: 'zap', soul: 'dark', fire: 'fire' }[kind]); } return false; });
      // кружение: рисунок боя медленно поворачивается, бойцы переступают вокруг друг друга
      if (U[0] && U[1]) { const D = Math.hypot(this.now[0][0] - this.now[1][0], this.now[0][1] - this.now[1][1]), free = !this.over && F.f.every(f => f.stunT <= 0 && f.downT <= 0 && !f.dash) && !(this.cinT > 0); if ((this.pT -= sd) < 0) { this.pT = .9 + Math.random() * 1.5; this.pd = Math.random() < .28 ? 0 : (this.pd || 1) * (Math.random() < .3 ? -1 : 1); if (!this.pd && Math.random() < .5) this.pd = 1; } const to = free ? (this.pd || 0) * clamp(1.5 / Math.max(1.6, D), .16, .62) : 0; this.pr += (to - this.pr) * Math.min(1, sd * 5); this.phi += this.pr * sd; }
      const cp = Math.cos(this.phi), sp_ = Math.sin(this.phi), turn = (x, z) => [x * cp + z * sp_, z * cp - x * sp_];
      const k = clamp(this.acc / .05, 0, 1); for (let i = 0; i < 2; i++) { const u = U[i], f = F.f[i]; if (!u) continue; const [x, z] = turn(this.prev[i][0] + (this.now[i][0] - this.prev[i][0]) * k, this.prev[i][1] + (this.now[i][1] - this.prev[i][1]) * k);
        { const o = u.lung; let to = 0; if (o) { o.t += sd; if (o.t > 0) to = o.k; if (o.t > o.d) u.lung = 0; if (!f.swing) u.lung = 0; } u.off = (u.off || 0) + (to - (u.off || 0)) * Math.min(1, sd * (to ? 16 : 7)); u.rec = (u.rec || 0) * Math.exp(-sd * 5.5); } if (sd > 1e-5 && !u.dead) { const vx = clamp((x - u.bx) / sd, -6, 6), vz = clamp((z - u.bz) / sd, -6, 6), c = Math.cos(-u.yaw), s = Math.sin(-u.yaw), q = Math.min(1, sd * 14); u.vel.x += (vx * c + vz * s - u.vel.x) * q; u.vel.z += (-vx * s + vz * c - u.vel.z) * q; } if (!u.dead) { if (u.jump) { const J = u.jump; J.t += sd; const q = Math.min(1, J.t / J.d); u.pos.y = Math.sin(q * Math.PI) * J.h; if (q >= 1) { u.jump = null; u.pos.y = 0; fx.dust(x, z, 7, 1.1); } } u.bx = x; u.bz = z; const q = u.off - u.rec * .55; u.rq2 = (u.rq2 || 0) + (q - (u.rq2 || 0)) * Math.min(1, sd * 22); u.pos.x = x + Math.sin(u.yaw) * u.rq2; u.pos.z = z + Math.cos(u.yaw) * u.rq2; } else u.vel.set(0, 0, 0); const o = U[1 - i]; if (o && !u.dead && !this.over && !(u.iceT > 0) && !(u.stoneT > 0)) { const y = Math.atan2(o.pos.x - u.pos.x, o.pos.z - u.pos.z); let d = y - u.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); u.yaw += d * Math.min(1, sd * 10); } u.rq.setFromAxisAngle(Y, u.yaw); u.uni.uBlood.value += ((fx.blood ? clamp((1 - f.hp / f.max) * .72 - .10, 0, .6) : 0) - u.uni.uBlood.value) * Math.min(1, dt * 3);
        const c = this.center(i, 1.1); if (f.burnS > 1 && !this.over && Math.random() < dt * (10 + f.burnS)) fx.flames(c.clone().add(new V((Math.random() - .5) * .3, (Math.random() - .5) * .8, (Math.random() - .5) * .3)), 1, .08); if (f.poisonS > 1 && !this.over && Math.random() < dt * (3 + f.poisonS * .4)) fx.puff(c, 1, HUE.liel, .3, { al: .28, s: .8 }); if (f.bleed > 0 && fx.blood && !this.over && Math.random() < dt * (3 + f.bleed * .7)) { c.y = .7 + Math.random() * .6; fx.gore(c, 0, 0, .0); }
        const sN = Math.floor(u.phase / Math.PI); if (u.walk > .5 && sN !== u.sN) { u.sN = sN; fx.dust(u.pos.x, u.pos.z, 2, .7); this.on.sound?.('step'); arenaScuff(this.arena, u); }
        const pt = this.pets[i], w = f.wolf; if (pt && w) { const [wx, wz] = turn(w.x, w.y), dx = wx - pt.pos.x, dz = wz - pt.pos.z, m = Math.min(1, sd * 9); pt.pos.x += dx * m; pt.pos.z += dz * m; const y = Math.atan2(U[1 - i].pos.x - pt.pos.x, U[1 - i].pos.z - pt.pos.z); let d = y - pt.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); pt.yaw += d * Math.min(1, sd * 8); pt.rq.setFromAxisAngle(Y, pt.yaw); pt.vel.set(0, 0, w.moving ? 4.5 : 0); advance(pt, sd); } }
      if (this.over) { this.over += dt; if (this.over > (this.speed > 1 ? 1.6 : 2.5) && !this.doneSent) { this.doneSent = true; this.on.done?.(); } } else this.doneSent = false;
    }
    U.forEach((u, i) => { if (!u) return; u.flash = (u.flash || 0) * Math.exp(-dt * 7); u.uni.uFlash.value += (u.flash - u.uni.uFlash.value) * (1 - Math.exp(-dt * 26)); if (this.mode === 'fight' && F?.f[i]) this.status(i, sd); advance(u, u.iceT > 0 || u.stoneT > 0 ? sd * .02 : sd); this.ambient(u, sd); }); fx.weapons(U, sd);
    this.arena.update(dt); this.camera(dt); fx.update(sd, this.cam);
  }
  camera(dt) {
    const c = this.cam, U = this.units, t = this.ct, k = this.cc, asp = innerWidth / innerHeight, tv = Math.tan(c.fov * Math.PI / 360), tall = asp < .8, p = this.pad, fw = 1 - (p.l + p.r) / innerWidth, fh = 1 - (p.t + p.b) / innerHeight;
    if (this.mode === 'fight' && U[0] && U[1]) { const a = U[0].pos, b = U[1].pos, dist = Math.hypot(a.x - b.x, a.z - b.z); t.x = (a.x + b.x) / 2; t.z = (a.z + b.z) / 2; this.ang += dt * .05; const base = Math.atan2(b.x - a.x, b.z - a.z), turnIn = .72 + clamp((dist - 3.5) * .06, 0, .38); t.a = base - Math.PI / 2 + Math.sin(this.ang * 2.1) * (tall ? .16 : .34) + (tall ? turnIn : 0) + (this.over ? .2 : 0); const span = tall ? dist * Math.max(Math.cos(turnIn - .16), this.snap ? 0 : Math.abs(Math.cos(k.a - base + Math.PI / 2))) * 1.2 + 1.5 : dist + (this.over ? 1.7 : 2.5), h = this.over ? 2.3 : 2.75; t.d = Math.max(span / 2 / (tv * asp * Math.max(.4, fw)), h / 2 / (tv * Math.max(.3, fh))) + .6; t.d = clamp(t.d, 4.4, tall ? 17.5 : 15); t.h = tall ? 1.5 + t.d * .20 : 1.25 + t.d * .27; t.y = tall ? 1.05 : .92; if (this.over) { const w = this.fight.winner; t.x = U[w].pos.x * .7 + t.x * .3; t.z = U[w].pos.z * .7 + t.z * .3; t.d *= .86; } else if (this.cin > .02 && U[this.cinW]) { const w = U[this.cinW].pos, q = this.cin * (tall ? .22 : .5); t.x += (w.x - t.x) * q; t.z += (w.z - t.z) * q; t.d *= 1 - (tall ? .06 : .24) * this.cin; t.h *= 1 - .16 * this.cin; } }
    else { const bust = this.mode === 'prep' && tall, z = U[0]?.sc || 1, h = (this.mode === 'pick' ? 2.46 : bust ? 1.62 : 2.5) * Math.max(1, z); t.x = t.z = 0; t.y = (bust ? 1.42 : 1.10) * z; t.a = -.92 + Math.sin(this.arena.t / 5.2) * .20; t.d = Math.max(h / 2 / (tv * Math.max(.25, fh)), 1.5 / 2 / (tv * asp * Math.max(.3, fw))); t.h = bust ? 1.4 : 1.12; }
    const s = this.snap ? 1 : 1 - Math.exp(-dt * (this.mode === 'fight' ? 2.6 + this.cin * 5 : 5)); this.snap = false; let da = t.a - k.a; da = Math.atan2(Math.sin(da), Math.cos(da)); let ra = da * s; if (this.mode === 'fight' && s < 1 && dt > 0) { const w = (.26 + .5 * clamp(Math.abs(da) - .7, 0, 1)) * dt; ra = clamp(ra, -w, w); this.va = (this.va || 0) + (ra / dt - (this.va || 0)) * Math.min(1, dt * 5); ra = this.va * dt; } else this.va = 0; k.a += ra; for (const n of ['d', 'h', 'y', 'x', 'z']) k[n] += (t[n] - k[n]) * s;
    // оба бойца всегда в кадре: расстояние считается по настоящему повороту камеры
    if (this.mode === 'fight' && U[0] && U[1] && !this.over) { let need = 0; const sa = Math.sin(k.a), ca = Math.cos(k.a); for (const u of U) { const x = u.pos.x - k.x, z = u.pos.z - k.z; need = Math.max(need, (Math.abs(x * ca - z * sa) + .55) / (tv * asp * Math.max(.4, fw)) + x * sa + z * ca); } need = Math.min(need, 19); if (need > k.d) k.d += s === 1 ? need - k.d : Math.min((need - k.d) * (1 - Math.exp(-dt * 14)), dt * 11); }
    this.shake *= Math.exp(-dt * 6); const sh = this.reduce ? 0 : this.shake * .022, T = this.arena.t; let dd = k.d, px = k.x + Math.sin(k.a) * dd, pz = k.z + Math.cos(k.a) * dd; const rr = Math.hypot(px, pz), lim = R - 1.3; if (rr > lim) { k.over = rr - lim; } const hh = k.h + (rr > lim ? (rr - lim) * .78 + 1.2 * Math.min(1, (rr - lim)) : 0);
    c.position.set(px + Math.sin(T * 41) * sh, hh + Math.sin(T * 37 + 1) * sh, pz + Math.sin(T * 43 + 2) * sh); c.lookAt(k.x, k.y, k.z); cut.uCut.value = Math.max(1.2, k.d * .5, k.d - 5); c.setViewOffset(innerWidth, innerHeight, (p.r - p.l) / 2, (p.b - p.t) / 2, innerWidth, innerHeight);
    const sx = this.sun, tx = 10.4 / this.q.shadow, S = this.sb ??= (() => { const z = SUN.clone().normalize(), x = new V(0, 1, 0).cross(z).normalize(); return [x, z.clone().cross(x), z]; })(), q = this.sv2 ??= new V(); q.set(k.x, .5, k.z); const s0 = Math.round(q.dot(S[0]) / tx) * tx, s1 = Math.round(q.dot(S[1]) / tx) * tx, s2 = q.dot(S[2]); sx.target.position.set(0, 0, 0).addScaledVector(S[0], s0).addScaledVector(S[1], s1).addScaledVector(S[2], s2); sx.position.copy(sx.target.position).addScaledVector(SUN, 20); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }
  render() { this.post.render(this.scene, this.cam, this.cam.position.distanceTo(new V(this.cc.x, this.cc.y, this.cc.z))); }
  frame(dt) {
    if (dt > 0 && dt < .12 && !document.hidden) { this.ft += (dt * 1000 - this.ft) * .05; this.fc = (this.fc || 0) + 1; this.fa = (this.fa || 0) + dt; } // долгие паузы (загрузка, свёрнутая вкладка) в счёт не идут
    if (this.fc > 50 && this.fa > 1) { this.fc = 0; this.fa = 0; this.tune(); }
    this.update(dt); this.render();
  }
  // подбор скорости. На телефоне чёткость бережём: сначала убираем мелочи (мех, затенение) и только потом точки, не ниже 0,7
  // снижаем, только если это правда ускоряет: экран на 30 кадрах в экономном режиме от этого не ускорится
  tune() {
    const low = Math.min(1, this.low / this.base), slow = this.ft > (this.lim || this.min); this.sl = slow ? (this.sl || 0) + 1 : 0; this.ok = slow ? 0 : (this.ok || 0) + 1; const set = k => { this.dprK = k; this.resize(); this.sl = this.ok = 0; };
    if (this.sl >= 2) {
      if (this.phone && this.ft < 45 && !Rig.lite) { this.lite(); this.sl = 0; return; } if (this.phone && this.ft < 45 && this.post.ao && !this.post.noao) { this.post.noao = 1; this.sl = 0; return; }
      const w = this.was; if (w && !this.flat && this.dprK <= Math.max(.71, low + .01) && this.ft > w.ft * .92) { this.flat = 1; this.lim = Math.min(42, Math.max(this.min, w.ft * 1.12)); this.was = null; this.post.noao = 0; set(w.k); return; }
      if (this.dprK > low + .01) { this.was ??= { k: this.dprK, ft: this.ft }; set(this.ft > 28 && this.dprK > .7 && !this.phone ? .7 : Math.max(low, this.dprK * .87)); this.back = Math.min(40, (this.back || 10) * 2); } else { if (!Rig.lite) this.lite(); if (this.post.ao && !this.post.noao) this.post.noao = 1; }
    } else if (this.ok > 3) { this.was = null; if (this.ok > (this.back || 20) && this.dprK < 1 && this.mode !== 'fight') set(Math.min(1, this.dprK * 1.12)); }
  }
  // шейдеры новых бойцов собираются в фоне, до выхода на арену
  async ready(root) {
    // Временные эффекты сцены могут исчезнуть, пока compileAsync опрашивает программы.
    const r = this.r;
    r.setRenderTarget(this.post.main);
    let compilation;
    try { compilation = r.compileAsync(root, this.cam, this.scene); }
    finally { r.setRenderTarget(null); }
    await compilation;
  }
  // частота экрана: замер до начала рисования
  async hz() { const t = []; await new Promise(r => { let l = 0; const f = q => { if (l) t.push(q - l); l = q; t.length < 24 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); setTimeout(r, 1500); }); if (t.length > 10) { t.sort((a, b) => a - b); this.lim = Math.min(42, Math.max(this.min, t[t.length >> 1] * 1.17)); } }
  lite() { Rig.lite = true; this.fx.q = { ...this.fx.q, fx: Math.min(this.fx.q.fx, .5) }; for (const u of [...this.units, ...this.pets]) { u?.meshes?.forEach(m => { if (m.shell % 2) m.visible = false; }); if (!this.phone || this.mode === 'fight') u?.lod?.(1); } }
  head2(i, out) { const u = this.units[i]; if (!u || u.dead) return null; const v = this.hv ??= new V(); u.world('head', v, (this.ho ??= new V()).set(0, u instanceof Human ? .52 : .45, 0)); v.project(this.cam); out.x = Math.round(((v.x * .5 + .5) * innerWidth) * 2) / 2; out.y = Math.round(((-v.y * .5 + .5) * innerHeight) * 2) / 2; return out; }
  screen(i, out, y = 2.05) { const u = this.units[i]; if (!u) return null; const v = u instanceof Human ? u.world('head', new V(), new V(0, .32, 0)) : u.world('head', new V(), new V(0, .35, 0)); v.project(this.cam); out.x = (v.x * .5 + .5) * innerWidth; out.y = (-v.y * .5 + .5) * innerHeight; return out; }
}
const Y = new V(0, 1, 0);
// движение считается шагами не длиннее 0,05 с: на 4× при низкой частоте кадров пружины иначе разгоняются и герой улетает
function advance(u, d) { const n = Math.max(1, Math.ceil(d / .05 - 1e-6)); for (let i = 0; i < n; i++) u.update(d / n); }
function arenaScuff(a, u) { if (Math.random() < .6) a.dab(u.pos.x + (Math.random() - .5) * .3, u.pos.z + (Math.random() - .5) * .3, .11, 'g', .16); }
function clearStatus(u) { const n = u.uni; n.uBlood.value = n.uTintK.value = n.uIce.value = n.uGhost.value = n.uBurnE.value = n.uPow.value = 0; u.group.visible = true; }
