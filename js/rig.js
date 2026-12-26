// Загрузка моделей и живая анимация: позы задаются точками рук, ног и направлением оружия, суставы решаются обратной кинематикой.
import * as THREE from 'three';
import { material, newUniforms } from './materials.js';
// рисунок лица: цвет бровей, оттенок губ, [тени у глаз, брови, губы, морщины]
const FACE = { // брови, губы, [глазницы, брови, губы, морщины], [белок r,g,b, свечение радужки]
  cassius: ['#20140c', '#c87a6a', [.9, .4, .3, .3], [.5, .30, .12, 3]], eira: ['#5a6c86', '#4a5c80', [.6, .9, .8, 0], [.70, .86, 1, 1.9]], morok: ['#1a2014', '#8a8a60', [1, .2, .2, .3], [.30, .55, .16, 4]], hagor: ['#0c0706', '#8a3a30', [.9, 1, .3, .8], [.75, .45, .15, 1.8]], lucius: ['#0e0a14', '#6a4a88', [.8, 1, .6, .4], [.80, .66, 1, 2.2]], saira: ['#2a100a', '#8a3a34', [.8, .95, .9, 0], [.90, .82, .70, .8]], valdemar: ['#202426', '#404648', [1, 0, .1, .2], [.10, .50, .42, 4]], aurelia: ['#6a2410', '#b84a40', [.6, .95, .95, 0], [.98, .86, .62, 1.3]],
  gortak: ['#2a2410', '#8a7a4a', [.8, .7, .4, .6], [.80, .74, .5, .6]], ren: ['#20140c', '#a05a48', [.6, .7, .4, 0], [.8, .72, .4, 2]], liel: ['#6a4c90', '#e0788a', [.4, .95, .9, 0], [.93, .93, .92, .15]], torvin: ['#8d8f96', '#c88476', [.6, .5, .5, .4], [.84, .86, .90, .35]], selis: ['#0c3230', '#3f9a8c', [.6, .9, .95, 0], [.72, .78, .45, .8]], azkar: ['#140806', '#7a3a2c', [1, .5, .4, .6], [.5, .16, .04, 3]], moloch: ['#1c0a08', '#8a3a2a', [.9, .8, .4, .7], [.75, .45, .1, 1.6]],
  tm: ['#20140c', '#c87a6a', [.5, .9, .6, 0]], tf: ['#20140c', '#d8606a', [.5, .9, .8, 0]] };
import { Cape } from './cape.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
const cache = {};
// сжатая модель: gzip + разности соседних вершин
async function unpack(u8) {
  const V = new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(V.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(V.subarray(4, 4 + n))); let at = 4 + n;
  // треугольники: байт на штуку — ребро из очереди и третья вершина (см. tools/mesh.mjs)
  const tris = (ni, [nc, ne]) => {
    let c = at, x = at + nc; at = x + ne; const I = new Uint16Array(ni), ea = new Uint16Array(16), eb = new Uint16Array(16), vs = new Uint16Array(16); let e = 0, w = 0, hi = -1, last = 0;
    const vx = k => { let v; if (k === 0) v = last = ++hi; else if (k < 15) return vs[(w - k) & 15]; else { let z = 0, sh = 0, q; do { q = V[x++]; z |= (q & 127) << sh; sh += 7; } while (q > 127); v = last = last + (z & 1 ? -((z + 1) >> 1) : z >> 1); if (v > hi) hi = v; } vs[w++ & 15] = v; return v; };
    for (let i = 0; i < ni; i += 3) { const k = V[c++]; let p, q, r; if (k < 240) { const s = (e - 1 - (k >> 4)) & 15; p = ea[s]; q = eb[s]; r = vx(k & 15); } else { p = vx(k & 15); q = vx(V[c++]); r = vx(V[c++]); } I[i] = p; I[i + 1] = q; I[i + 2] = r; ea[e & 15] = q; eb[e++ & 15] = p; ea[e & 15] = r; eb[e++ & 15] = q; ea[e & 15] = p; eb[e++ & 15] = r; } return I;
  };
  const wide = (nv, comp, k) => { const o = new Float32Array(nv * comp); for (let c = 0; c < comp; c++) { let p = 0; for (let i = 0, j = c; i < nv; i++, j += comp) { const q = V[at + i] | V[at + nv + i] << 8; p = (p + ((q >>> 1) ^ -(q & 1))) << 16 >> 16; o[j] = p / k; } at += nv * 2; } return o; };
  const thin = (T, nv, comp, k) => { const o = new T(nv * comp); for (let c = 0; c < comp; c++) { let p = 0; for (let i = 0, j = c; i < nv; i++, j += comp) { p = p + V[at++] & 255; o[j] = k ? (p << 24 >> 24) / k : p; } } return o; };
  H.geos = H.groups.map(({ mat, nv, ni, x, ni2, x2 }) => {
    const i1 = tris(ni, x), i2 = x2 && tris(ni2, x2), G = new THREE.BufferGeometry(), A = (nm, a, c, z) => G.setAttribute(nm, new THREE.BufferAttribute(a, c, z));
    A('position', wide(nv, 3, 8000), 3); A('duv', wide(nv, 2, 2048), 2); A('normal', thin(Float32Array, nv, 3, 63), 3); A('tint', thin(Uint8Array, nv, 4), 4, true); A('cur', thin(Int8Array, nv, 1), 1, true); A('skinIndex', thin(Uint8Array, nv, 4), 4); A('skinWeight', thin(Uint8Array, nv, 4), 4, true); G.setIndex(new THREE.BufferAttribute(i1, 1));
    let L = G; if (i2) { L = new THREE.BufferGeometry(); for (const k in G.attributes) L.setAttribute(k, G.attributes[k]); L.setIndex(new THREE.BufferAttribute(i2, 1)); } // облегчённая сетка для боя: те же вершины, меньше треугольников
    return { mat, G, L };
  });
  return H;
}
// тень: все части героя одной грубой сеткой, рисуется одним вызовом
function shade(geos) {
  const m = new Map(), P = [], J = [], W = [], I = [], C = 84; for (const { mat, L } of geos) { if (mat === 'eye' || mat === 'glow') continue; const p = L.attributes.position.array, j = L.attributes.skinIndex.array, w = L.attributes.skinWeight.array, ix = L.index.array, to = new Map(), at = v => { let r = to.get(v); if (r === undefined) { const k = ((Math.round(p[v * 3] * C) + 1024) * 2048 + Math.round(p[v * 3 + 1] * C) + 1024) * 2048 + Math.round(p[v * 3 + 2] * C) + 1024; r = m.get(k); if (r === undefined) { r = P.length / 3; m.set(k, r); P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); for (let i = 0; i < 4; i++) { J.push(j[v * 4 + i]); W.push(w[v * 4 + i]); } } to.set(v, r); } return r; }; for (let i = 0; i < ix.length; i += 3) { const a = at(ix[i]), b = at(ix[i + 1]), c = at(ix[i + 2]); if (a !== b && b !== c && a !== c) I.push(a, b, c); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(W), 4, true)); G.setIndex(I); G.setDrawRange(0, 0); return G;
}
const shadeM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
export function loadModel(base, id, low) {
  return cache[id] ??= fetch(`${base}m/${id}.json`, low ? { priority: 'low' } : undefined).then(r => { if (!r.ok) throw new Error(`${id}: ${r.status}`); return r.json(); }).then(async ({ b64 }) => {
    const t = atob(b64), u8 = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u8[i] = t.charCodeAt(i);
    const h = await unpack(u8); if (h.groups[0]?.x2) h.shade = shade(h.geos); return h;
  }).catch(e => { delete cache[id]; throw e; });
}
const t1 = new V3(), t2 = new V3(), t3 = new V3(), mA = new M4(), mB = new M4(), qT = new Q4();
// поворот, переводящий пару (d0,r0) в (d1,r1)
function frame(d0, r0, d1, r1, out) {
  t1.copy(d0).normalize(); t2.copy(r0).addScaledVector(t1, -r0.dot(t1)).normalize(); t3.crossVectors(t1, t2); mA.makeBasis(t1, t2, t3).transpose();
  t1.copy(d1).normalize(); t2.copy(r1).addScaledVector(t1, -r1.dot(t1)); if (t2.lengthSq() < 1e-6) t2.set(t1.y, t1.z, t1.x).addScaledVector(t1, -(t1.x * t1.y + t1.y * t1.z + t1.z * t1.x)); t2.normalize(); t3.crossVectors(t1, t2); mB.makeBasis(t1, t2, t3).multiply(mA);
  return out.setFromRotationMatrix(mB);
}
export class Rig {
  constructor(model, scene, id) {
    this.model = model; this.J = {}; this.P = {}; this.Q = {};
    this.uni = newUniforms(); const fc = FACE[id]; if (fc) { const [hx, hy, hz] = model.joints.head; if (model.face) this.uni.uHead.value.set(...model.face); else this.uni.uHead.value.set(hx, hy, hz, model.hd || 1); this.uni.uBrow.value.set(fc[0]); this.uni.uLip.value.set(fc[1]); this.uni.uFaceO.value.set(...fc[2]); if (fc[3] && model.hb) this.uni.uEyeC.value.set(...fc[3]); } if (model.eye) this.uni.uEye.value.set(...model.eye, model.hd * (model.es || 1)); this.sc = model.scale || 1;
    this.bones = model.bones.map(n => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; this.J[n] = new V3(...model.joints[n]); this.P[n] = this.J[n].clone(); this.Q[n] = new Q4(); return b; });
    this.skel = new THREE.Skeleton(this.bones, this.bones.map((b, i) => new M4().makeTranslation(this.J[model.bones[i]].clone().negate())));
    this.group = new THREE.Group(); this.meshes = model.geos.map(({ mat, G }) => {
      const m = new THREE.SkinnedMesh(G, material(mat, this.uni, null, !model.ds)); m.frustumCulled = false; m.castShadow = !model.shade; m.receiveShadow = true; m.bind(this.skel, new M4()); if (model.ds || mat !== 'skin' && mat !== 'fur' && mat !== 'eye' && mat !== 'glow') m.material.side = THREE.DoubleSide; this.group.add(m); return m;
    });
    if (model.shade) { const G = model.shade, m = new THREE.SkinnedMesh(G, shadeM); m.frustumCulled = false; m.castShadow = true; m.bind(this.skel, new M4()); m.onBeforeShadow = () => G.setDrawRange(0, Infinity); m.onAfterShadow = () => G.setDrawRange(0, 0); this.group.add(m); }
    // мех: слои-оболочки с волосками
    const shells = Rig.shells; if (shells) model.geos.forEach(({ mat, G }) => { if (mat !== 'fur') return; const len = FUR[id] ?? .022; for (let k = 1; k <= shells; k++) { const m = new THREE.SkinnedMesh(G, material(mat, this.uni, { k: k / shells, len }, !model.ds)); m.shell = k; if (Rig.lite && k % 2) m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.bind(this.skel, new M4()); this.group.add(m); this.meshes.push(m); } });
    // подвесные кости: косы, змеи, крылья — запаздывают за телом
    this.ex = Object.entries(model.extra || {}).map(([n, e]) => { const r = new V3(...e.e).sub(this.J[n]); return { n, p: e.p, k: e.k, s: e.s, r, len: r.length(), d: r.clone().normalize(), tip: new V3(), vel: new V3(), ph: Math.random() * 6, side: this.J[n].x > 0 ? 1 : -1, init: false }; });
    scene.add(this.group); this.root = new M4(); this.pos = new V3(); this.yaw = 0; this.rq = new Q4(); this.time = Math.random() * 9;
  }
  flush() {
    this.sv ??= new V3(); this.sv.setScalar(this.sc * (this.grow ?? 1)); this.root.compose(this.pos, this.rq, this.sv);
    this.model.bones.forEach((n, i) => { mA.compose(this.P[n], this.Q[n], ONE); this.bones[i].matrixWorld.multiplyMatrices(this.root, mA); });
  }
  dangle(dt) {
    const h = Math.min(dt, .033); this.iq ??= new Q4(); this.iq.copy(this.rq).invert();
    for (const e of this.ex) {
      this.attach(e.n, e.p); const q = this.Q[e.n], A = L.a.copy(this.P[e.n]), rest = L.e.copy(e.r).applyQuaternion(this.Q[e.p]);
      if (e.k === 'wing') { const f = Math.sin(this.time * (1.5 + (this.flap || 0) * 7) + .3) * (.14 + (this.flap || 0) * .35); E.set(-.10 - f * .4, -e.side * (f + .12 - (this.flap || 0) * .3), e.side * (f * .5 + (this.flap || 0) * .15)); q.copy(this.Q[e.p]).multiply(qT.setFromEuler(E)); continue; }
      // кончик живёт в мировых координатах и тянется к позе покоя
      const tg = L.d.copy(A).add(rest); if (e.k === 'snake') tg.add(L.u.set(Math.sin(this.time * 2.1 + e.ph), Math.cos(this.time * 1.7 + e.ph * 2), Math.sin(this.time * 1.3 + e.ph * 3)).multiplyScalar(e.len * .22)); tg.applyMatrix4(this.root);
      if (!e.init || h <= 0) { if (!e.init) { e.tip.copy(tg); e.init = true; } } else { e.vel.addScaledVector(L.p.copy(tg).sub(e.tip), 90 * e.s * h); if (e.k === 'dangle') e.vel.y -= 5 * h; e.vel.multiplyScalar(Math.exp(-7.5 * h)); if (e.vel.lengthSq() > 64) e.vel.setLength(8); e.tip.addScaledVector(e.vel, h); }
      const w = L.p.copy(e.tip).sub(this.pos).applyQuaternion(this.iq).divideScalar(this.sc).sub(A); if (w.lengthSq() < 1e-6) w.copy(rest); w.normalize(); const c = w.angleTo(L.u.copy(rest).normalize()); if (c > 1.1) w.lerp(L.u, 1 - 1.1 / c).normalize();
      const rd = L.u.copy(e.d).applyQuaternion(this.Q[e.p]); q.setFromUnitVectors(rd, w).multiply(this.Q[e.p]); e.tip.copy(A).addScaledVector(w, e.len).applyMatrix4(this.root);
    }
  }
  world(n, out, off) { out.copy(off || ZERO).applyQuaternion(this.Q[n]).add(this.P[n]); return out.applyMatrix4(this.root); }
  // точка привязки кости pn → n
  attach(n, pn) { this.P[n].copy(this.J[n]).sub(this.J[pn]).applyQuaternion(this.Q[pn]).add(this.P[pn]); }
  limb(a, b, c, target, pole, refA, refB, refBPosed) { // двухкостная ОК
    const A = this.P[a], l1 = L.a.copy(this.J[b]).sub(this.J[a]).length(), l2 = L.a.copy(this.J[c]).sub(this.J[b]).length();
    const d = L.d.copy(target).sub(A); let r = d.length(); const mx = (l1 + l2) * .998; if (r > mx) { d.multiplyScalar(mx / r); r = mx; } if (r < .08) { d.setLength(.08); r = .08; }
    const u = L.u.copy(d).divideScalar(r), p = L.p.copy(pole).addScaledVector(u, -pole.dot(u)).normalize(), x = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    this.P[b].copy(A).addScaledVector(u, x).addScaledVector(p, h); this.P[c].copy(A).add(d);
    frame(L.a.copy(this.J[b]).sub(this.J[a]), refA, L.e.copy(this.P[b]).sub(A), p, this.Q[a]);
    frame(L.a.copy(this.J[c]).sub(this.J[b]), refB, L.e.copy(this.P[c]).sub(this.P[b]), refBPosed || p, this.Q[b]);
  }
  lod(k) { if (this.lk === k || !this.model.shade) return; this.lk = k; this.model.geos.forEach(({ G, L }, i) => { this.meshes[i].geometry = k ? L : G; }); }
  dispose() { this.group.removeFromParent(); this.off = true; this.cape?.dispose(); this.meshes.forEach(m => m.material.dispose()); this.skel.dispose(); }
}
const wrap = a => a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
// какие руки свободны от оружия: 1 — левая, 2 — правая
const FREE = { caster: 3, claws: 3, fists: 3, convict: 1, spear: 1, staff: 1, katana: 1, great: 1, axe: 1, hammer: 1 };
const FUR = { wolf: .030, hagor: .026, eira: .030 };
export const setShells = n => { Rig.shells = n; };
const ONE = new V3(1, 1, 1), ZERO = new V3(), L = { a: new V3(), d: new V3(), u: new V3(), p: new V3(), e: new V3() };
const FWD = new V3(0, 0, 1), BACK = new V3(0, 0, -1), E = new THREE.Euler();

// ---------- Позы человека. Координаты рук — относительно груди; X влево, Y вверх, Z к врагу.
const CH = { hp: 3, hr: 3, cr: 3, hd: 3, gR: 3, wR: 3, pR: 3, gL: 3, wL: 3, pL: 3, fL: 3, fR: 3, fy: 2 };
const base = { hp: [0, -.07, 0], hr: [.05, -.42, 0], cr: [.12, .12, 0], hd: [0, .26, 0], gR: [-.26, -.12, .26], wR: [.1, .75, .6], pR: [-.6, -.8, -.35], gL: [.24, -.10, .30], wL: [-.3, .7, .5], pL: [.7, -.75, -.3], fL: [.13, 0, .24], fR: [-.17, 0, -.24], fy: [.12, -.85] };
const mk = (a, b) => { const o = {}; for (const k in CH) o[k] = [...((b && b[k]) || a[k])]; return o; };
// two — левая рука держит древко в точке t вдоль оружия
const STYLES = {
  hammer: { two: -.30, tw2: .30, guard: mk(base, { gR: [-.16, -.10, .36], wR: [.35, .85, .25], hp: [0, -.09, -.02], pL: [.8, -.6, 0] }), atk: [
    [{ gR: [-.24, .34, -.02], wR: [-.25, .35, -.9], cr: [-.22, -.30, 0], hr: [-.05, -.65, 0], hp: [0, -.03, -.08], fL: [.13, .05, .20] }, { gR: [-.02, -.10, .46], wR: [.12, -.12, 1], cr: [.50, .32, 0], hr: [.20, -.15, 0], hp: [0, -.17, .14], fL: [.13, 0, .42] }, { gR: [.06, -.34, .36], wR: [.25, -.62, .75], cr: [.62, .40, 0], hr: [.24, -.05, 0], hp: [0, -.22, .16], fL: [.13, 0, .42] }],
    [{ gR: [-.44, .02, -.05], wR: [-.85, .25, -.5], cr: [.05, -.75, 0], hr: [.05, -.80, 0], hp: [0, -.08, -.06] }, { gR: [-.02, -.06, .46], wR: [.05, .0, 1], cr: [.22, .35, 0], hr: [.10, -.05, 0], hp: [0, -.13, .10], fL: [.13, 0, .34] }, { gR: [.30, -.02, .28], wR: [.95, .1, .25], cr: [.20, .85, 0], hr: [.10, .25, 0], hp: [0, -.13, .10], fL: [.13, 0, .34] }]],
    ult: [{ gR: [-.10, .52, .02], wR: [0, .3, -.95], cr: [-.38, -.05, 0], hr: [-.12, -.4, 0], hp: [0, .10, -.10], hd: [-.2, .2, 0] }, { gR: [-.02, -.28, .46], wR: [.05, -.55, .85], cr: [.75, .15, 0], hr: [.35, -.2, 0], hp: [0, -.36, .20], fL: [.16, 0, .48] }, { gR: [-.02, -.36, .42], wR: [.05, -.72, .7], cr: [.85, .15, 0], hr: [.38, -.2, 0], hp: [0, -.40, .20], fL: [.16, 0, .48] }] },
  shield: { guard: mk(base, { gL: [-.02, .02, .36], wL: [.15, 1, .05], pL: [.95, -.35, .15], gR: [-.34, -.08, .10], wR: [.1, .62, .75], cr: [.10, .02, 0], hp: [0, -.10, 0] }), atk: [
    [{ gR: [-.40, .22, -.10], wR: [-.35, .85, -.4], cr: [.0, -.50, 0], gL: [.12, 0, .34] }, { gR: [-.08, .02, .52], wR: [.35, .25, .95], cr: [.22, .52, 0], hr: [.10, -.1, 0], hp: [0, -.13, .14], fL: [.13, 0, .38], gL: [.24, -.04, .16] }, { gR: [.20, -.24, .38], wR: [.8, -.45, .5], cr: [.28, .75, 0], hr: [.10, .05, 0], hp: [0, -.14, .14], fL: [.13, 0, .38], gL: [.28, -.04, .10] }],
    [{ gR: [-.36, -.10, -.10], wR: [.05, .1, 1], cr: [.05, -.60, 0] }, { gR: [-.08, .04, .58], wR: [.05, .05, 1], cr: [.18, .62, 0], hr: [.10, 0, 0], hp: [0, -.15, .20], fL: [.13, 0, .44], gL: [.22, 0, .16] }, { gR: [-.12, .02, .50], wR: [.1, .1, 1], cr: [.18, .5, 0], hr: [.10, -.1, 0], hp: [0, -.14, .16], fL: [.13, 0, .44], gL: [.2, 0, .2] }]],
    ult: [{ gL: [.06, -.06, .20], cr: [.12, .3, 0], hp: [0, -.20, -.12] }, { gL: [.0, .06, .56], cr: [.25, -.25, 0], hr: [.15, -.3, 0], hp: [0, -.14, .26], fL: [.13, 0, .48], gR: [-.40, .10, -.02], wR: [-.3, .9, -.1] }, { gL: [.0, .06, .50], cr: [.22, -.1, 0], hp: [0, -.14, .22], fL: [.13, 0, .48] }], block: { gL: [-.02, .14, .40], cr: [.02, -.1, 0], hp: [0, -.16, -.08], hd: [.25, .2, 0] } },
  dual: { guard: mk(base, { gR: [-.30, .06, .16], wR: [.35, .8, .35], gL: [.20, -.12, .38], wL: [-.45, .55, .7], hp: [0, -.12, 0], fL: [.15, 0, .28], fR: [-.18, 0, -.28] }), atk: [
    [{ gR: [-.42, .24, -.08], wR: [-.6, .7, -.4], cr: [0, -.55, 0] }, { gR: [-.02, .02, .50], wR: [.45, .1, .9], cr: [.18, .45, 0], hr: [.1, -.1, 0], hp: [0, -.15, .12], fL: [.15, 0, .38] }, { gR: [.30, -.20, .24], wR: [.95, -.3, -.1], cr: [.2, .75, 0], hr: [.1, .1, 0], hp: [0, -.15, .12], fL: [.15, 0, .38] }],
    [{ gL: [.42, .20, .02], wL: [.7, .7, -.3], cr: [0, .55, 0], hr: [.05, -.1, 0], gR: [-.20, -.18, .20] }, { gL: [.02, .02, .52], wL: [-.4, .1, .9], cr: [.18, -.40, 0], hr: [.1, -.5, 0], hp: [0, -.15, .12], fL: [.15, 0, .38] }, { gL: [-.26, -.18, .30], wL: [-.95, -.3, .1], cr: [.2, -.65, 0], hr: [.1, -.7, 0], hp: [0, -.15, .12], fL: [.15, 0, .38] }],
    [{ gR: [-.34, .36, -.02], wR: [-.2, .8, -.6], gL: [.34, .36, -.02], wL: [.2, .8, -.6], cr: [-.2, .2, 0] }, { gR: [-.12, -.02, .50], wR: [.2, 0, 1], gL: [.12, -.02, .50], wL: [-.2, 0, 1], cr: [.4, .35, 0], hr: [.12, -.2, 0], hp: [0, -.18, .16], fL: [.15, 0, .4] }, { gR: [.10, -.28, .36], wR: [.6, -.7, .4], gL: [-.10, -.30, .40], wL: [-.6, -.7, .4], cr: [.5, .35, 0], hr: [.12, -.2, 0], hp: [0, -.2, .16], fL: [.15, 0, .4] }]], spin: 1 },
  spear: { two: -.42, guard: mk(base, { gR: [-.22, -.13, .12], wR: [.22, .10, 1], cr: [.12, -.18, 0], hr: [.05, -.62, 0], hd: [0, .7, 0], pR: [-.7, -.4, -.7] }), twoT: .37, atk: [
    [{ gR: [-.30, -.12, -.20], wR: [.20, .06, 1], cr: [.05, -.50, 0], hp: [0, -.10, -.10] }, { gR: [-.12, -.02, .36], wR: [.04, .02, 1], cr: [.22, .28, 0], hr: [.12, -.25, 0], hp: [0, -.17, .24], fL: [.13, 0, .52], hd: [0, .1, 0] }, { gR: [-.16, -.05, .24], wR: [.08, .04, 1], cr: [.20, .12, 0], hr: [.10, -.35, 0], hp: [0, -.15, .18], fL: [.13, 0, .52] }],
    [{ gR: [-.32, .22, -.12], wR: [.12, .02, 1], cr: [-.05, -.50, 0], hp: [0, -.03, -.08] }, { gR: [-.10, .16, .34], wR: [.04, -.22, 1], cr: [.32, .25, 0], hr: [.12, -.25, 0], hp: [0, -.12, .22], fL: [.13, 0, .48] }, { gR: [-.16, .10, .24], wR: [.08, -.15, 1], cr: [.25, .1, 0], hr: [.10, -.35, 0], hp: [0, -.12, .18], fL: [.13, 0, .48] }]],
    ult: [{ gR: [-.34, -.16, -.30], wR: [.2, .12, 1], cr: [.15, -.80, 0], hr: [.1, -.95, 0], hp: [0, -.24, -.20], hd: [0, 1.1, 0] }, { gR: [-.08, .02, .46], wR: [.02, .04, 1], cr: [.28, .40, 0], hr: [.2, -.1, 0], hp: [0, -.24, .42], fL: [.13, 0, .74] }, { gR: [-.10, .0, .40], wR: [.02, .06, 1], cr: [.26, .3, 0], hr: [.2, -.1, 0], hp: [0, -.24, .40], fL: [.13, 0, .74] }] },
  axe: { two: -.28, tw2: .32, guard: mk(base, { gR: [-.16, -.10, .34], wR: [-.30, .80, .45], hp: [0, -.10, 0], cr: [.18, .05, 0], pL: [.8, -.6, 0] }), atk: null },
  bow: { guard: mk(base, { hr: [.03, -1.05, 0], cr: [.03, -.12, 0], hd: [0, 1.12, 0], gL: [.40, -.16, .22], wL: [.1, .9, .3], gR: [-.14, -.16, .22], wR: [-.2, .5, .8], fL: [.06, 0, .24], fR: [-.10, 0, -.22], fy: [-.35, -1.4], pL: [.2, -1, 0] }), atk: [
    [{ gL: [.60, .16, .02], wL: [0, 1, .02], gR: [-.17, .17, .02], wR: [0, .9, .2], pR: [-1, .15, -.1], pL: [0, -1, -.2], cr: [-.02, -.38, 0], hd: [0, 1.32, 0] }, { gL: [.61, .16, .02], wL: [0, 1, .02], gR: [-.20, .18, .0], wR: [0, .9, .2], pR: [-1, .15, -.1], cr: [-.03, -.38, 0], hd: [0, 1.32, 0] }, { gL: [.60, .13, .03], wL: [.15, .95, .15], gR: [-.36, .16, -.06], wR: [-.3, .9, 0], pR: [-1, .1, -.3], cr: [-.02, -.42, 0], hd: [0, 1.32, 0] }]] },
  dagger: { guard: mk(base, { gR: [-.20, -.02, .30], wR: [.2, .45, .85], gL: [.20, -.08, .34], wL: [-.2, .45, .85], hp: [0, -.14, 0], cr: [.22, .1, 0], fL: [.13, 0, .28], fR: [-.17, 0, -.26] }), atk: [
    [{ gR: [-.32, -.10, -.02], wR: [.1, .1, 1], cr: [.15, -.5, 0] }, { gR: [-.02, .06, .56], wR: [.1, .1, 1], cr: [.3, .55, 0], hr: [.1, 0, 0], hp: [0, -.17, .18], fL: [.13, 0, .42] }, { gR: [-.08, .02, .46], wR: [.3, .1, .9], cr: [.28, .4, 0], hr: [.1, -.1, 0], hp: [0, -.17, .15], fL: [.13, 0, .42] }],
    [{ gL: [.34, .12, .02], wL: [.5, .6, .4], cr: [.1, .5, 0], hr: [.05, -.1, 0] }, { gL: [.0, .06, .54], wL: [-.5, .05, .85], cr: [.28, -.4, 0], hr: [.1, -.5, 0], hp: [0, -.17, .16], fL: [.13, 0, .42] }, { gL: [-.22, -.04, .36], wL: [-.95, 0, .3], cr: [.28, -.6, 0], hr: [.1, -.6, 0], hp: [0, -.17, .14], fL: [.13, 0, .42] }]], spin: 1 },
  staff: { two: -.40, guard: mk(base, { gR: [-.28, -.06, .22], wR: [.12, .96, .20], gL: [.22, -.18, .24], wL: [0, .5, .8], hp: [0, -.03, 0], hr: [.03, -.35, 0], fL: [.12, 0, .18], fR: [-.14, 0, -.16] }), one: 1, atk: [
    [{ gR: [-.38, .18, -.06], wR: [-.1, .9, -.4], cr: [-.08, -.5, 0], gL: [.26, .02, .36] }, { gR: [-.08, .12, .44], wR: [.1, .55, .85], cr: [.22, .4, 0], hr: [.08, -.1, 0], hp: [0, -.09, .10], fL: [.13, 0, .32], gL: [.36, -.12, .02] }, { gR: [-.10, .04, .40], wR: [.15, .6, .75], cr: [.2, .3, 0], hr: [.08, -.1, 0], hp: [0, -.09, .08], fL: [.13, 0, .32], gL: [.36, -.14, .0] }]],
    ult: [{ gR: [-.16, .50, .10], wR: [0, 1, .1], cr: [-.30, 0, 0], hr: [-.05, -.3, 0], hd: [-.35, .2, 0], gL: [.40, .36, .10], hp: [0, .03, 0] }, { gR: [-.12, -.02, .42], wR: [0, .85, .5], cr: [.35, .2, 0], hr: [.12, -.2, 0], gL: [.30, .10, .44], hp: [0, -.14, .1], fL: [.13, 0, .32] }, { gR: [-.12, -.02, .42], wR: [0, .85, .5], cr: [.35, .2, 0], hr: [.12, -.2, 0], gL: [.32, .16, .44], hp: [0, -.14, .1], fL: [.13, 0, .32] }] },
};
STYLES.axe.atk = [[STYLES.hammer.atk[0][0], { gR: [-.04, .04, .52], wR: [.10, .0, 1], cr: [.38, .26, 0], hr: [.16, -.2, 0], hp: [0, -.15, .14], fL: [.13, 0, .42] }, { gR: [.02, -.16, .48], wR: [.20, -.50, .82], cr: [.44, .32, 0], hr: [.18, -.1, 0], hp: [0, -.19, .16], fL: [.13, 0, .42] }], STYLES.hammer.atk[1]]; STYLES.axe.ult = STYLES.hammer.ult;
// новые стили героев
const noL = a => a.map(k => k.map(({ gL, wL, pL, ...r }) => r));
STYLES.butcher = { guard: mk(base, { gR: [-.36, .04, .18], wR: [-.10, .85, .45], gL: [.34, -.20, .26], wL: [.1, .45, .85], pL: [.8, -.5, -.4], hp: [0, -.10, 0], cr: [.10, .05, 0], fL: [.17, 0, .22], fR: [-.20, 0, -.22] }), atk: noL([[{ gR: [-.38, .42, -.08], wR: [-.35, .6, -.7], cr: [-.15, -.50, 0], hp: [0, -.05, -.08] }, { gR: [-.06, .02, .52], wR: [.25, .05, .95], cr: [.42, .42, 0], hr: [.14, -.1, 0], hp: [0, -.17, .16], fL: [.17, 0, .40] }, { gR: [.12, -.28, .40], wR: [.55, -.65, .55], cr: [.52, .60, 0], hr: [.16, 0, 0], hp: [0, -.20, .16], fL: [.17, 0, .40] }], STYLES.shield.atk[0]]),
  throw: [{ gL: [.46, .22, -.22], wL: [.5, .6, -.6], cr: [-.05, .75, 0], hr: [0, .1, 0], hp: [0, -.08, -.10] }, { gL: [.04, .12, .58], wL: [0, .05, 1], cr: [.25, -.50, 0], hr: [.1, -.5, 0], hp: [0, -.17, .20], fL: [.17, 0, .42] }, { gL: [.20, -.10, .10], wL: [.1, .3, .9], cr: [-.05, .40, 0], hr: [0, -.1, 0], hp: [0, -.14, -.06] }],
  ult: [{ gR: [-.44, .20, .12], gL: [.44, .20, .12], cr: [-.25, 0, 0], hp: [0, -.06, -.08] }, { gR: [-.12, .0, .52], wR: [.3, .4, .8], gL: [.12, .0, .52], wL: [-.3, .4, .8], cr: [.55, 0, 0], hd: [.1, 0, 0], hp: [0, -.20, .24], fL: [.17, 0, .44] }, { gR: [-.18, .10, .42], wR: [.3, .7, .5], gL: [.18, .10, .42], wL: [-.3, .7, .5], cr: [.28, 0, 0], hp: [0, -.16, .18], fL: [.17, 0, .44] }] };
STYLES.katana = { two: -.20, guard: mk(base, { gR: [-.12, -.16, .34], wR: [.16, .72, .66], hp: [0, -.11, 0], cr: [.10, -.12, 0], hr: [.05, -.50, 0], pL: [.8, -.6, 0], fL: [.13, 0, .30], fR: [-.18, 0, -.28] }), atk: [STYLES.hammer.atk[1], [{ gR: [.24, -.22, .10], wR: [.85, -.25, -.45], cr: [.10, .65, 0], hr: [.05, .1, 0], hp: [0, -.14, -.04] }, { gR: [-.04, .06, .50], wR: [.05, .30, .95], cr: [.12, -.20, 0], hr: [.10, -.3, 0], hp: [0, -.12, .16], fL: [.13, 0, .42] }, { gR: [-.36, .30, .18], wR: [-.75, .65, .15], cr: [-.05, -.75, 0], hr: [.08, -.7, 0], hp: [0, -.08, .16], fL: [.13, 0, .42] }], STYLES.hammer.atk[0]], ult: [{ gR: [-.30, -.20, -.06], wR: [-.4, -.25, -.9], cr: [.25, -.85, 0], hr: [.1, -.9, 0], hp: [0, -.26, -.06], hd: [0, .9, 0] }, STYLES.hammer.atk[1][1], STYLES.hammer.atk[1][2]], spin: 1 };
STYLES.great = { ...STYLES.hammer, two: -.24, guard: mk(base, { gR: [-.18, -.18, .32], wR: [-.18, .88, .42], hp: [0, -.09, 0], cr: [.10, -.06, 0], hr: [.05, -.48, 0], pL: [.8, -.6, 0], fL: [.15, 0, .28], fR: [-.19, 0, -.26] }), atk: [STYLES.hammer.atk[1], [STYLES.hammer.atk[0][0], { gR: [-.04, .08, .50], wR: [.08, .10, 1], cr: [.30, .22, 0], hr: [.12, -.2, 0], hp: [0, -.14, .14], fL: [.15, 0, .42] }, { gR: [.0, -.12, .46], wR: [.16, -.42, .88], cr: [.36, .26, 0], hr: [.14, -.12, 0], hp: [0, -.17, .16], fL: [.15, 0, .42] }], STYLES.katana.atk[1]] };
STYLES.caster = { guard: mk(base, { gR: [-.30, -.08, .28], wR: [.3, .6, .7], gL: [.30, -.12, .30], wL: [-.3, .6, .7], hp: [0, -.04, 0], cr: [.04, 0, 0], hr: [.03, -.3, 0], fL: [.14, 0, .18], fR: [-.16, 0, -.18] }), atk: [
  [{ gR: [-.44, .22, -.10], wR: [-.4, .8, -.3], gL: [.24, .02, .34], cr: [-.08, -.60, 0] }, { gR: [-.04, .12, .56], wR: [0, .75, .6], gL: [.38, -.10, .0], cr: [.22, .50, 0], hr: [.1, 0, 0], hp: [0, -.10, .14], fL: [.14, 0, .36] }, { gR: [-.08, .06, .48], wR: [0, .75, .6], gL: [.38, -.12, .02], cr: [.18, .35, 0], hp: [0, -.09, .10], fL: [.14, 0, .36] }],
  [{ gL: [.44, .22, -.10], wL: [.4, .8, -.3], gR: [-.24, .02, .34], cr: [-.08, .60, 0] }, { gL: [.04, .12, .56], wL: [0, .75, .6], gR: [-.38, -.10, .0], cr: [.22, -.50, 0], hr: [.1, -.5, 0], hp: [0, -.10, .14], fL: [.14, 0, .36] }, { gL: [.08, .06, .48], wL: [0, .75, .6], gR: [-.38, -.12, .02], cr: [.18, -.35, 0], hp: [0, -.09, .10], fL: [.14, 0, .36] }]],
  ult: [{ gR: [-.34, .52, .06], wR: [0, 1, .1], gL: [.34, .52, .06], wL: [0, 1, .1], cr: [-.30, 0, 0], hd: [-.35, .1, 0], hp: [0, .05, -.04] }, { gR: [-.20, .10, .50], wR: [.2, .5, .8], gL: [.20, .10, .50], wL: [-.2, .5, .8], cr: [.40, 0, 0], hp: [0, -.16, .12], fL: [.14, 0, .36] }, { gR: [-.24, .14, .46], wR: [.2, .6, .7], gL: [.24, .14, .46], wL: [-.2, .6, .7], cr: [.32, 0, 0], hp: [0, -.14, .10], fL: [.14, 0, .36] }] };
STYLES.claws = { ...STYLES.caster, guard: mk(base, { gR: [-.40, -.12, .26], wR: [.3, .55, .7], gL: [.40, -.14, .28], wL: [-.3, .55, .7], hp: [0, -.12, 0], cr: [.22, 0, 0], hd: [-.05, .25, 0], hr: [.05, -.3, 0], fL: [.17, 0, .24], fR: [-.20, 0, -.24] }) };
STYLES.fists = { guard: mk(base, { gR: [-.40, -.20, .24], wR: [.4, .3, .8], gL: [.40, -.20, .26], wL: [-.4, .3, .8], hp: [0, -.08, 0], cr: [.18, 0, 0], fL: [.18, 0, .20], fR: [-.20, 0, -.20] }), atk: [STYLES.dual.atk[2], ...noL([STYLES.shield.atk[1]])], ult: STYLES.caster.ult };
STYLES.convict = { guard: mk(STYLES.shield.guard, { gL: [.24, -.14, .24], wL: [0, .5, .8], pL: [.7, -.75, -.3] }), atk: STYLES.shield.atk.map(a => a.map(({ gL, ...r }) => r)) };
const CALM = { hp: [0, -.02, 0], hr: [0, -.12, 0], cr: [.03, .05, 0], hd: [.02, .10, 0], gR: [-.36, -.36, .12], wR: [-.12, -.35, .95], pR: [-.8, -.2, -.6], gL: [.35, -.36, .10], wL: [.12, -.35, .95], pL: [.8, -.2, -.6], fL: [.14, 0, .10], fR: [-.15, 0, -.08], fy: [.28, -.42] };
const CALMS = { hammer: { gR: [-.27, -.30, .24], wR: [.62, .62, .28] }, axe: { gR: [-.44, -.34, .20], wR: [-.40, .90, .12], pR: [-.8, -.5, -.4] }, great: { gR: [-.44, -.34, .20], wR: [-.42, .90, .16], pR: [-.8, -.5, -.4] }, spear: { gR: [-.42, -.02, .16], wR: [-.02, 1, .04], pR: [-.6, -.9, -.3] }, staff: { gR: [-.42, .0, .18], wR: [-.02, 1, .06], pR: [-.6, -.9, -.3] }, shield: { gL: [.27, -.20, .30], wL: [.02, 1, .06], pL: [1, -.35, -.3], gR: [-.38, -.34, .14], wR: [-.16, -.52, .84] }, bow: { gL: [.34, -.24, .30], wL: [.06, .94, .30], pL: [.7, -.8, -.4], hr: [0, -.2, 0] } };
Object.assign(CALMS, { butcher: { gR: [-.42, -.34, .16], wR: [-.14, -.48, .86], gL: [.40, -.30, .16], wL: [.1, .1, 1] }, katana: { gR: [-.38, -.34, .14], wR: [-.18, -.56, .80], gL: [.34, -.40, .06] }, great: { gR: [-.40, -.30, .18], wR: [-.18, -.50, .84] }, caster: { gR: [-.36, -.10, .24], wR: [.2, .9, .3], gL: [.36, -.16, .24], wL: [-.2, .9, .3], pL: [.8, -.5, -.4], pR: [-.8, -.5, -.4] }, claws: { gR: [-.42, -.22, .20], wR: [.1, .4, .9], gL: [.42, -.24, .20], wL: [-.1, .4, .9], cr: [.12, .05, 0] }, fists: { gR: [-.44, -.36, .14], gL: [.44, -.36, .14], cr: [.14, 0, 0] }, dual: { gR: [-.40, -.34, .12], wR: [-.26, -.58, .76], gL: [.40, -.34, .12], wL: [.26, -.58, .76] } });
const DOWN = { hp: [0, -.86, .28], hr: [1.42, -.25, .22], cr: [.10, .18, .1], hd: [-.35, .75, 0], gR: [-.42, .22, .10], wR: [.2, .9, .1], gL: [.36, .28, .06], wL: [0, .9, .2], pR: [-1, 0, .3], pL: [1, 0, .3], fL: [.22, .06, -.55], fR: [-.14, .06, -.62], fy: [.6, -.4] };
const KNEEL = { hp: [0, -.50, .02], hr: [.18, -.3, .06], cr: [.42, .1, .05], hd: [.55, .1, 0], gR: [-.32, -.34, .22], wR: [.1, -.35, .9], gL: [.18, -.28, .28], wL: [0, .5, .8], fL: [.16, 0, .30], fR: [-.14, .02, -.38] };
const WIN = { gR: [-.24, .56, .06], wR: [-.05, 1, .1], cr: [-.18, .1, 0], hr: [0, -.15, 0], hd: [-.25, .1, 0], hp: [0, -.02, 0], fL: [.15, 0, .10], fR: [-.17, 0, -.10], gL: [.34, -.24, .06], fy: [.2, -.5] };
const WHIRL = { gR: [-.44, .02, .26], wR: [-.95, .06, .30], pR: [-.6, -.8, -.2], gL: [.42, .06, .20], wL: [.95, .06, .30], cr: [.10, -.25, .08], hr: [.05, 0, 0], hp: [0, -.16, 0], fL: [.24, 0, .10], fR: [-.24, 0, -.10] };
const STAGGER = { hp: [.02, -.12, -.10], hr: [-.05, -.3, .05], cr: [.38, .1, .10], hd: [.40, .1, .1], gR: [-.34, -.26, .14], wR: [-.1, .05, .95], gL: [.32, -.26, .16], wL: [0, .3, .9] };
const lerpPose = (o, a, b, k) => { for (const n in CH) for (let i = 0; i < CH[n]; i++) o[n][i] = a[n][i] + ((b[n] ?? a[n])[i] - a[n][i]) * k; return o; };
const full = (g, p) => { const o = {}; for (const k in CH) o[k] = p?.[k] || g[k]; return o; };
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, ein = x => x * x * x;
const set = (v, a) => v.set(a[0], a[1], a[2]);
const CAPES = { cassius: { a: [.13, .008, .012], b: [.36, .025, .025], w: .68, len: 1.28, rag: .7, glow: [.9, .25, .06] }, morok: { a: [.012, .030, .020], b: [.045, .085, .050], w: .66, len: 1.18, rag: 2, glow: [.30, .75, .10] }, lucius: { a: [.030, .012, .085], b: [.13, .06, .30], w: .64, len: 1.28, glow: [.95, .62, .20] }, saira: { a: [.075, .040, .018], b: [.22, .14, .07], w: .46, len: .82, rag: 1.2, glow: [.6, .4, .12] }, aurelia: { a: [.26, .020, .016], b: [.55, .07, .03], w: .62, len: 1.26, glow: [1.5, .7, .15] }, eira: { a: [.035, .060, .11], b: [.36, .52, .68], w: .56, len: 1.26, rag: .5, glow: [.25, .55, .8] }, liel: { a: [.05, .16, .13], b: [.16, .42, .30], w: .36, len: .86, glow: [.2, 1, .6] }, torvin: { a: [.012, .022, .085], b: [.05, .12, .34], w: .62, len: 1.26, glow: [.75, .55, .20] }, valdemar: { a: [.018, .024, .025], b: [.055, .085, .080], w: .70, len: 1.28, rag: 1.7, glow: [.10, .60, .40] }, azkar: { a: [.02, .008, .012], b: [.16, .02, .03], w: .52, len: 1.1, rag: 1.6, glow: [1.6, .18, .06] }, rakhan: { a: [.10, .02, .02], b: [.30, .06, .03], w: .60, len: 1.1, rag: 1, glow: [1.5, .4, .08] }, moloch: 0 };
export class Human extends Rig {
  constructor(model, scene, id, style) {
    super(model, scene, id); this.id = id; this.S = STYLES[style]; this.style = style; this.ak = (this.J.foreL.distanceTo(this.J.armL) + this.J.handL.distanceTo(this.J.foreL)) / .55; this.wx = this.J.armL.x - .19;
    this.cur = mk(this.S.guard); this.g = mk(this.S.guard); this.o = mk(this.S.guard); this.act = null; this.fade = 1; this.from = mk(this.S.guard);
    this.kick = [0, 0, 0, 0, 0, 0]; this.kv = [0, 0, 0, 0, 0, 0]; this.phase = 0; this.walk = 0; this.vel = new V3(); this.dead = 0; this.stun = 0; this.stunK = 0; this.win = 0; this.spin = 0;
    const m = model, mir = a => new V3(-a[0], a[1], a[2]); this.rest = { gR: new V3(...m.grip), gL: mir(m.grip), w: new V3(...m.gripAx), eL: new V3(...m.edge), eR: mir(m.edge), oL: new V3(...m.out), oR: mir(m.out) };
    this.qH = { L: new Q4(), R: new Q4() }; this.v = Array.from({ length: 12 }, () => new V3());
    if (CAPES[id]) this.cape = new Cape(scene, CAPES[id], this.sc);
  }
  swing(ev, variant) {
    const S = this.S, set_ = ev.ult ? (S.ult || S.atk[S.atk.length - 1]) : S.atk[variant % S.atk.length]; this.keep(); this.act = { t: 0, wind: ev.hits[0], dur: ev.dur, keys: set_.map(p => full(S.guard, p)), hits: ev.hits, ult: ev.ult, multi: ev.hits.length };
  }
  twirl(d, n) { this.tw = { t: 0, d, n }; }
  gesture(k) { const g = this.S[k]; if (!g) return; this.keep(); this.act = { t: 0, wind: .2, dur: .75, keys: g.map(p => full(this.S.guard, p)), hits: [.2] }; }
  keep() { for (const k in CH) this.from[k] = [...this.cur[k]]; this.fade = 0; }
  interrupt() { if (this.act) { this.keep(); this.act = null; } }
  hit(power, side = 0) { const k = this.kv; k[0] -= 5.5 * power; k[1] += (side || (Math.random() - .5) * 2) * 7 * power; k[2] += (Math.random() - .5) * 4 * power; k[4] -= 1.0 * power; k[5] -= 2.0 * power; }
  block() { if (this.S.block && !this.act) { this.keep(); this.act = { t: 0, wind: .07, dur: .38, keys: [full(this.S.guard, this.S.block), full(this.S.guard, this.S.block), full(this.S.guard, this.S.block)], hits: [.07], block: 1 }; } this.kv[5] -= 1.4; this.kv[0] -= 1.5; }
  dodge() { const s = Math.random() < .5 ? 1 : -1; this.kv[3] += 3.2 * s; this.kv[2] += 6 * s; this.kv[5] -= 2.2; this.kv[4] -= 1.4; }
  die() { this.keep(); this.act = null; this.dead = 1e-4; }
  update(dt) {
    this.time += dt; const S = this.S, T = this.time, g = this.g; lerpPose(g, S.guard, S.guard, 0);
    // дыхание и мелкие движения
    const br = Math.sin(T * 1.9), sw = Math.sin(T * .8 + 1); g.cr[0] += br * .018; g.gR[1] += br * .010 + sw * .006; g.gL[1] += br * .010; g.wR[0] += sw * .05; g.hp[1] += br * .004; g.hp[0] += sw * .012; g.hd[1] += Math.sin(T * .53) * .06;
    this.calmK = (this.calmK ?? 1) + ((this.calm ? 1 : 0) - (this.calmK ?? 1)) * Math.min(1, dt * 7); if (this.calm && this.calmK > .98) this.calmK = 1; if (this.calmK > .01) lerpPose(g, g, full(CALM, { ...CALM, ...CALMS[this.style] }), this.calmK);
    let tgt = g;
    if (this.act) {
      const a = this.act; a.t += dt; const [w, c, f] = a.keys; let t = a.t; tgt = this.o;
      if (a.multi > 1 && t > a.wind && this.style !== 'bow') { // серия: чередуем удары
        const gap = a.hits[1] - a.hits[0], i = Math.min(a.multi - 1, Math.floor((t - a.wind) / gap)), k = Math.min(1, (t - a.wind - i * gap) / gap), n = S.atk[i % S.atk.length], n2 = S.atk[(i + 1) % S.atk.length]; lerpPose(tgt, full(S.guard, n[1]), full(S.guard, k < .5 ? n[2] : n2[0]), sm(k < .5 ? k * 2 : 1)); if (k >= .5) lerpPose(tgt, full(S.guard, n[2]), full(S.guard, n2[1]), sm((k - .5) * 2));
        if (S.spin) this.spin = sm((t - a.wind) / (gap * (a.multi - 1) + .12)) * Math.PI * 4;
      } else if (t < a.wind) { const u = t / a.wind; if (u < .62) lerpPose(tgt, g, w, sm(u / .62)); else lerpPose(tgt, w, c, ein((u - .62) / .38)); }
      else { const u = (t - a.wind) / Math.max(.05, a.dur - a.wind); if (u < .32) lerpPose(tgt, c, f, 1 - (1 - u / .32) ** 2); else lerpPose(tgt, f, g, sm((u - .32) / .68)); }
      if (a.t >= a.dur) { this.keep(); this.act = null; this.spin = 0; }
    } else this.spin = 0;
    if (this.whirl > 0) { this.whirl -= dt; this.wr = (this.wr || 0) - dt * 19; this.spin = this.wr; tgt = lerpPose(this.o, full(S.guard, WHIRL), full(S.guard, WHIRL), 0); if (this.whirl <= 0) { this.keep(); this.act = null; this.spin = this.wr = 0; } }
    else if (this.tw) { const w = this.tw; w.t += dt; const u = Math.min(1, w.t / w.d); this.spin = -sm(u) * w.n * Math.PI * 2; if (!this.act) tgt = lerpPose(this.o, full(S.guard, WHIRL), full(S.guard, WHIRL), 0); if (u >= 1) { this.tw = null; this.spin = 0; this.keep(); } }
    this.stunK += ((this.stun > 0 ? 1 : 0) - this.stunK) * Math.min(1, dt * 9); if (this.stun > 0) this.stun -= dt;
    if (this.stunK > .01 && !this.dead) { const s = full(S.guard, STAGGER); tgt = lerpPose(this.o, tgt, s, this.stunK); tgt.cr[2] += Math.sin(T * 4.2) * .07 * this.stunK; tgt.hp[0] += Math.sin(T * 2.6) * .04 * this.stunK; }
    if (this.win) { this.win = Math.min(1, this.win + dt * 1.3); tgt = lerpPose(this.o, tgt, full(S.guard, WIN), sm(this.win)); tgt.gR[1] += Math.sin(T * 5) * .03; }
    if (this.dead) { this.dead += dt; const d = this.dead, k = full(S.guard, KNEEL), z = full(S.guard, DOWN); tgt = lerpPose(this.o, d < .75 ? this.from : k, d < .75 ? k : z, d < .75 ? sm(d / .55) : Math.min(1, ((d - .75) / .55) ** 2.2)); }
    this.fade = Math.min(1, this.fade + dt / .11); if (this.fade < 1 && !this.dead) lerpPose(this.cur, this.from, tgt, sm(this.fade)); else lerpPose(this.cur, tgt, tgt, 0);
    // пружины отдачи
    for (let i = 0; i < 6; i++) { this.kv[i] += (-this.kick[i] * 170 - this.kv[i] * 17) * dt; this.kick[i] += this.kv[i] * dt; }
    if (this.dead > .4) for (let i = 0; i < 6; i++) this.kick[i] *= .8;
    this.solve(dt); this.root.compose(this.pos, this.rq, (this.sv ??= new V3()).setScalar(this.sc)); this.dangle(dt); this.flush(); this.cape?.update(dt, this);
  }
  solve(dt) {
    const c = this.cur, J = this.J, P = this.P, Q = this.Q, k = this.kick, v = this.v, S = this.S;
    // шаги
    const sp = Math.hypot(this.vel.x, this.vel.z) / this.sc; this.walk += (Math.min(1, sp / 1.6) - this.walk) * Math.min(1, dt * 10); if (this.dead) this.walk = 0;
    const run = Math.min(1, sp / 3.4), stride = .20 + .26 * run; this.phase += dt * (sp > .05 ? (sp / (stride * 4) + .5) * Math.PI * 2 : 0);
    const dirx = sp > .05 ? this.vel.x / sp / this.sc : 0, dirz = sp > .05 ? this.vel.z / sp / this.sc : 0;
    const ph = this.phase, wk = this.walk;
    const hip = v[0].set(c.hp[0] + k[3] * .5, J.hips.y + c.hp[1] + k[4] * .4 - wk * (.03 + .03 * run) + Math.abs(Math.sin(ph)) * .035 * wk, c.hp[2] + k[5] * .5);
    P.hips.copy(hip); E.set(c.hr[0] + wk * run * .16 * dirz + k[0] * .15, c.hr[1] * (1 - wk * .5) + this.spin + Math.sin(ph) * .10 * wk, c.hr[2] + k[2] * .2, 'YXZ'); Q.hips.setFromEuler(E);
    E.set(c.cr[0] * .5 + k[0] * .3, c.cr[1] * .5 + k[1] * .2, c.cr[2] * .5 + k[2] * .2, 'YXZ'); qT.setFromEuler(E); Q.spine.copy(Q.hips).multiply(qT); this.attach('spine', 'hips');
    Q.chest.copy(Q.spine).multiply(qT); this.attach('chest', 'spine');
    E.set(c.hd[0] * .5 - (c.cr[0] + c.hr[0]) * .35 + k[0] * .3, c.hd[1] * .5 + k[1] * .15, c.hd[2] * .5, 'YXZ'); qT.setFromEuler(E); Q.neck.copy(Q.chest).multiply(qT); this.attach('neck', 'chest'); Q.head.copy(Q.neck).multiply(qT); this.attach('head', 'neck');
    // правая рука и оружие
    const wd = v[1], grip = v[2];
    const iC = this.iqc ??= new Q4(); iC.copy(Q.chest).invert(); const B = this.torso ??= this.model.torso || [J.armL.x * .72, .30, .15, .0], af = this.af ??= Array.from({ length: 8 }, () => new V3()), sw = this.swv ??= { L: null, R: null };
    // насколько точка внутри туловища: 0 — снаружи, 1 — в центре
    const inside = (p, pad) => { const q = af[7].copy(p).sub(P.chest).applyQuaternion(iC); return Math.max(0, 1 - Math.hypot(q.x / (B[0] + pad), (q.y - .02) / (B[1] + pad), (q.z - B[3]) / (B[2] + pad))); };
    const two = S.two !== undefined && !S.one && !this.dead && !(this.calm && this.calmK > .5 && this.style !== 'hammer');
    const arm = s => {
      const R = s === 'R', sg = R ? -1 : 1, g = R ? c.gR : c.gL, w = R ? c.wR : c.wL, p = R ? c.pR : c.pL, sh = P['arm' + s], lim = .55 * this.ak; this.attach('arm' + s, 'chest'); let gp, wv;
      const own = () => { gp = set(v[3], g).multiplyScalar(this.ak); gp.x -= sg * -1 * (R && two ? -.05 : this.wx) * Math.min(1, Math.max(0, sg * g[0] * 4 + .2)); gp.applyQuaternion(Q.chest).add(P.chest); wv = set(v[4], w).normalize().applyQuaternion(Q.chest); };
      let hold = !R && two;
      if (hold) { // рука ищет на древке ближайшее место, до которого дотягивается, не проходя сквозь тело
        const t0 = S.twoT ?? S.two; let bt = t0, bc = 1e9; for (let i = 0; i <= 10; i++) { const tt = t0 * (.42 + i * .09); if (Math.abs(tt) < .11) continue; af[0].copy(grip).addScaledVector(wd, tt); const over = Math.max(0, af[0].distanceTo(sh) - lim * .97), k = Math.abs(tt - t0) * .3 + over * 9 + inside(af[0], .05) * 3 + inside(af[1].copy(af[0]).lerp(sh, .35), .0) * 1.5; if (k < bc) { bc = k; bt = tt; } }
        this.tt = this.tt === undefined ? bt : this.tt + (bt - this.tt) * Math.min(1, (dt || .016) * 26); gp = v[3].copy(grip).addScaledVector(wd, this.tt); wv = v[4].copy(wd);
        const far = Math.max(0, gp.distanceTo(sh) - lim * 1.0) + inside(gp, .02) * .4; this.rel = (this.rel ?? 0) + ((far > .34 ? 1 : 0) - (this.rel ?? 0)) * Math.min(1, (dt || .016) * 12);
      } else if (!R) this.rel = (this.rel ?? 1) + (1 - (this.rel ?? 1)) * Math.min(1, (dt || .016) * 12);
      if (!hold) own(); else if (this.rel > .01) { const a = af[2].copy(gp), b = af[3].copy(wv); own(); gp.lerp(a, 1 - this.rel); wv.lerp(b, 1 - this.rel).normalize(); }
      if (R && two) { this.attach('armL', 'chest'); for (let i = 0; i < 2; i++) { const q = af[2].copy(gp).addScaledVector(wv, this.tt ?? (S.twoT ?? S.two) * .7), o = q.distanceTo(P.armL) - lim * .98; if (o > 0) gp.addScaledVector(af[3].copy(P.armL).sub(q).normalize(), Math.min(o, .45)); } }
      if (R || !hold) for (let i = 0; i < 2; i++) { const d = inside(gp, .07); if (d > 0) { const q = af[4].copy(gp).sub(P.chest).applyQuaternion(iC); q.y -= .02; q.z -= B[3]; if (q.z < .02) q.z = .02; q.x += sg * .04; q.multiplyScalar(1 / Math.max(.25, 1 - d) * .55 + .45); q.y += .02; q.z += B[3]; gp.copy(q.applyQuaternion(Q.chest).add(P.chest)); } }
      // плечевой пояс: сустав тянется вслед за рукой
      const cl = af[5].copy(gp).sub(sh), cr = Math.min(1, cl.length() / lim); cl.normalize().multiplyScalar(.045 * cr * cr); cl.y = cl.y > 0 ? cl.y * 1.5 : cl.y * .35; sh.add(cl);
      const pole = set(v[5], p).applyQuaternion(Q.chest).normalize(), to = v[6].copy(gp).sub(sh); if (to.length() > lim) gp.copy(sh).addScaledVector(to, lim / to.length());
      const er = R ? this.rest.eR : this.rest.eL, gr = R ? this.rest.gR : this.rest.gL, or = R ? this.rest.oR : this.rest.oL, off = v[7].copy(gr).sub(J['hand' + s]), qh = this.qH[s], a = 'arm' + s, f = 'fore' + s, h = 'hand' + s, l1 = this['l1' + s] ??= J[f].distanceTo(J[a]), l2 = this['l2' + s] ??= J[h].distanceTo(J[f]);
      const ax0 = af[0].copy(J[h]).sub(J[f]).normalize(), th0 = this['th' + s] ??= (() => { const b = BACK.clone().addScaledVector(ax0, -BACK.dot(ax0)).normalize(), o = or.clone().addScaledVector(ax0, -or.dot(ax0)).normalize(); return Math.atan2(o.dot(ax0.clone().cross(b)), o.dot(b)); })();
      const free = !this.dead && (FREE[this.style] ?? 0) & (R ? 2 : 1) && !(hold && this.rel < .5), osg = this['os' + s] ??= Math.sign(or.dot(af[1].crossVectors(this.rest.w, ax0))) || 1;
      const fd = v[8], wr = v[9], wh = af[2]; this.limb(a, f, h, gp, pole, BACK, or); fd.copy(gp).sub(P[f]).normalize();
      const hand = () => { // кисть отклоняется в запястье не дальше естественного, остальной наклон берёт на себя оружие в кулаке
        const u = fd.dot(wv), S0 = .60; wh.copy(wv); if (Math.abs(u) > S0) { wh.addScaledVector(fd, -u).addScaledVector(pole, -.04); wh.addScaledVector(fd, -wh.dot(fd)).normalize().multiplyScalar(.80).addScaledVector(fd, S0 * Math.sign(u)); }
        frame(this.rest.w, er, wh, fd, qh); wr.copy(off).applyQuaternion(qh).negate().add(gp);
      }; hand();
      // локоть: перебираем положения вокруг оси плечо — запястье, ищем самое удобное
      for (let it = 0; it < 2; it++) {
        const d = af[3].copy(wr).sub(sh); let r = d.length(); const mx = (l1 + l2) * .995; if (r > mx) { d.multiplyScalar(mx / r); r = mx; wr.copy(sh).add(d); } r = Math.max(r, .09); const u = af[4].copy(d).divideScalar(r), p0 = af[5].copy(pole).addScaledVector(u, -pole.dot(u)); if (p0.lengthSq() < 1e-4) p0.set(0, -1, -.3).addScaledVector(u, u.y + .3 * u.z); p0.normalize(); const q0 = af[6].crossVectors(u, p0), x = (l1 * l1 - l2 * l2 + r * r) / (2 * r), H = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        if (it === 0) { let W = 0, A = 0; for (let i = -7; i <= 7; i++) { const ph = i * .22, cs = Math.cos(ph) * H, sn = Math.sin(ph) * H, e = af[0].copy(sh).addScaledVector(u, x).addScaledVector(p0, cs).addScaledVector(q0, sn), fw = af[1].copy(wr).sub(e).divideScalar(l2), dv = Math.abs(fw.dot(wv)), rx = Math.cos(ph), ry = Math.sin(ph), bx = p0.x * rx + q0.x * ry, by = p0.y * rx + q0.y * ry, bz = p0.z * rx + q0.z * ry, bd = bx * fw.x + by * fw.y + bz * fw.z, nx = bx - fw.x * bd, ny = by - fw.y * bd, nz = bz - fw.z * bd, ox = (wv.y * fw.z - wv.z * fw.y) * osg, oy = (wv.z * fw.x - wv.x * fw.z) * osg, oz = (wv.x * fw.y - wv.y * fw.x) * osg, sn2 = ox * (fw.y * nz - fw.z * ny) + oy * (fw.z * nx - fw.x * nz) + oz * (fw.x * ny - fw.y * nx), tw = free ? 0 : wrap(Math.atan2(sn2, ox * nx + oy * ny + oz * nz) - th0), k = 1.1 * Math.max(0, Math.abs(tw) - .9) ** 2 + ph * ph * .30 + 5 * Math.max(0, dv - .45) ** 2 + 9 * inside(e, .045) ** 2 + 14 * inside(fw.multiplyScalar(l2 * .5).add(e), .05) ** 2 + 2 * Math.max(0, e.y - Math.max(sh.y, wr.y) - .02), m = Math.exp(-k * 9); W += m; A += m * ph; } A /= W || 1; sw[s] = sw[s] === null ? A : sw[s] + (A - sw[s]) * Math.min(1, (dt || .016) * 16); }
        const pp = v[10].copy(p0).multiplyScalar(Math.cos(sw[s])).addScaledVector(q0, Math.sin(sw[s])); P[f].copy(sh).addScaledVector(u, x).addScaledVector(pp, H); P[h].copy(wr); fd.copy(wr).sub(P[f]).normalize(); if (it === 0) { if (free) { frame(af[0].copy(J[h]).sub(J[f]), BACK, fd, pp, qT); wv.lerp(af[1].copy(this.rest.w).applyQuaternion(qT), .72).normalize(); } hand(); } else {
          hand();
          frame(af[0].copy(J[f]).sub(J[a]), BACK, af[1].copy(P[f]).sub(sh), pp, Q[a]); const op = v[2].copy(or).applyQuaternion(qh);
          if (J['f1' + s]) { // скручивание предплечья и плеча распределено по длине
            const ax = af[0].copy(J[h]).sub(J[f]); frame(ax, BACK, fd, pp, Q[f]); frame(ax, or, fd, op, Q['f2' + s]); const q1 = Q['f1' + s].copy(Q[f]); q1.slerp(Q['f2' + s], .5); P['f1' + s].copy(P[f]); P['f2' + s].copy(P[f]);
            const n = 'us' + s; qT.setFromUnitVectors(af[1].copy(J[f]).sub(J[a]).normalize(), af[0].copy(P[f]).sub(sh).applyQuaternion(iC).normalize()); Q[n].copy(Q.chest).multiply(qT); P[n].copy(sh); const d = Q[n].dot(Q[a]) < 0 ? -1 : 1; Q[n].set(Q[n].x * d, Q[n].y * d, Q[n].z * d, Q[n].w * d).slerp(Q[a], .35);
          } else frame(af[0].copy(J[h]).sub(J[f]), or, fd, op, Q[f]);
        }
      }
      Q[h].copy(qh); gp.copy(off).applyQuaternion(qh).add(P[h]); if (R) { wd.copy(wv); grip.copy(gp); }
      if (J['wp' + s]) { frame(this.rest.w, er, wv, fd, Q['wp' + s]); P['wp' + s].copy(gp); }
    };
    arm('R'); arm('L');
    // ноги
    const st = Math.sin(ph), ct = Math.cos(ph);
    for (const s of ['L', 'R']) {
      const st0 = Math.abs(J['foot' + s].x) - .135, f0 = s === 'L' ? c.fL : c.fR, f = [f0[0] + (s === 'L' ? st0 : -st0), f0[1], f0[2]], sg = s === 'L' ? 1 : -1, yaw = s === 'L' ? c.fy[0] : c.fy[1], a = st * sg, lift = Math.max(0, ct * sg) * (.09 + .10 * run); this.attach('thigh' + s, 'hips');
      const nx = f[0] * (1 - wk * .25), nz = f[2] * (1 - wk * .9); let x = nx + dirx * a * stride * wk, z = nz + dirz * a * stride * wk; if (this.spin) { const cs = Math.cos(this.spin), sn = Math.sin(this.spin), x0 = x; x = x0 * cs + z * sn; z = -x0 * sn + z * cs; }
      const pitch = wk * (lift * 3.4 - .25 * Math.max(0, a) * run) + (f[1] > 0 ? 1.1 * Math.min(1, f[1] * 16) * (this.dead ? 1 : .2) : 0); const ank = v[5].set(x + c.hp[0] * .15, J.footL.y + f[1] + lift * wk + Math.max(0, pitch) * .06, z);
      const y2 = yaw * (1 - wk * .6) + this.spin, pole = v[6].set(Math.sin(y2 * .7) + sg * .10, .05, Math.cos(y2 * .7)); if (this.dead > .75) pole.set(sg * .3, -1, .2);
      this.limb('thigh' + s, 'shin' + s, 'foot' + s, ank, pole, FWD, FWD); E.set(pitch, y2, 0, 'YXZ'); Q['foot' + s].setFromEuler(E);
    }
  }
  along(s, t, f, out = new V3()) { const k = this.tm ??= new V3(); const b = (this.J['wp' + s] ? 'wp' : 'hand') + s; k.copy(s === 'R' ? this.rest.gR : this.rest.gL).sub(this.J[b]).addScaledVector(this.rest.w, t); if (f) k.addScaledVector(s === 'R' ? this.rest.eR : this.rest.eL, f); return this.world(b, out, k); }
  tip(out, t = .7) { return this.world('handR', out, this.tmp ??= new V3()).add(this.v[11].copy(this.v[1]).applyQuaternion(this.rq).multiplyScalar(t)); }
}

// ---------- Звери
export class Beast extends Rig {
  constructor(model, scene, id) {
    super(model, scene, id); this.id = id; this.kind = id; this.act = null; this.phase = Math.random() * 6; this.walk = 0; this.vel = new V3(); this.dead = 0; this.stun = 0; this.win = 0; this.kp = 0; this.kpv = 0; this.size = id === 'wolf' ? .75 : id === 'lion' ? 1 : 1.25; this.v = [new V3(), new V3(), new V3()];
  }
  swing(ev, i) { this.act = { t: 0, wind: ev.hits[0], dur: ev.dur, k: i % 2 }; }
  interrupt() { this.act = null; } hit(p) { this.kpv -= 5 * p; } block() { } dodge() { this.kpv -= 6; } die() { this.act = null; this.dead = 1e-4; }
  update(dt) {
    this.time += dt; const { J, P, Q, v } = this, T = this.time, s = this.size; this.kpv += (-this.kp * 150 - this.kpv * 15) * dt; this.kp += this.kpv * dt;
    const sp = Math.hypot(this.vel.x, this.vel.z); this.walk += (Math.min(1, sp / 1.2) - this.walk) * Math.min(1, dt * 9); const run = Math.min(1, sp / 4), wk = this.dead ? 0 : this.walk, st = (.16 + .30 * run) * s; this.phase += dt * (sp / (st * 4) + .3) * 6.28; const ph = this.phase;
    let lunge = 0, jaw = .06 + .04 * Math.sin(T * 3), up = 0, hdn = 0, claw = 0;
    if (this.act) { const a = this.act; a.t += dt; const u = a.t / a.wind, w = (a.t - a.wind) / Math.max(.05, a.dur - a.wind); if (u < 1) { lunge = u < .6 ? -.16 * sm(u / .6) : -.16 + .62 * ein((u - .6) / .4); jaw = .1 + .6 * sm(u * 1.4); up = u < .6 ? sm(u / .6) * .10 : .10 + .12 * sm((u - .6) / .4); } else { lunge = .46 * (1 - sm(w)); jaw = .7 * (1 - sm(w * 3)) + .08; up = .22 * (1 - sm(w * 1.4)); } claw = a.k ? Math.max(0, lunge) * 1.6 : 0; hdn = -up * .6; if (a.t > a.dur) this.act = null; }
    if (this.stun > 0) { this.stun -= dt; hdn += .35; } const gal = Math.sin(ph) * run * wk, br = Math.sin(T * 2.2) * .008 * s, dk = this.dead ? Math.min(1, (this.dead += dt) / .7) : 0, dd = dk * dk;
    P.hips.copy(J.hips); P.hips.y += br + gal * .05 * s - .35 * dd * J.hips.y; P.hips.z += lunge * .8 * s + this.kp * .4; E.set(-up * .9 - gal * .13 + this.kp * .2, 0, dd * 1.35); Q.hips.setFromEuler(E); if (dd) P.hips.y = J.hips.y * (1 - dd) + dd * .20 * s;
    E.set(gal * .16 + br * 2, Math.sin(ph * .5) * .04 * wk, 0); qT.setFromEuler(E); Q.spine.copy(Q.hips).multiply(qT); this.attach('spine', 'hips'); Q.chest.copy(Q.spine).multiply(qT); this.attach('chest', 'spine');
    E.set(up * 1.2 + hdn + .12 * wk + gal * -.12 + this.kp * .5, Math.sin(T * .7) * .10 * (1 - wk), 0); qT.setFromEuler(E); Q.neck.copy(Q.chest).multiply(qT); this.attach('neck', 'chest'); E.set(-hdn * .4 - up * .4, Math.sin(T * .7 + .4) * .10 * (1 - wk), Math.sin(T * 9) * .03 * (this.act ? 1 : 0)); qT.setFromEuler(E); Q.head.copy(Q.neck).multiply(qT); this.attach('head', 'neck'); E.set(jaw, 0, 0); qT.setFromEuler(E); Q.jaw.copy(Q.head).multiply(qT); this.attach('jaw', 'head');
    E.set(.15 * wk, Math.sin(T * 1.6) * .22, 0); qT.setFromEuler(E); Q.tail1.copy(Q.hips).multiply(qT); this.attach('tail1', 'hips'); Q.tail2.copy(Q.tail1).multiply(qT); this.attach('tail2', 'tail1');
    for (const sd of ['L', 'R']) {
      const sg = sd === 'L' ? 1 : 0;
      for (const fr of [1, 0]) {
        const off = fr ? (sg ? 0 : Math.PI * (1 - run * .75)) : (sg ? Math.PI * (1 - run * .1) : run * .9 * Math.PI), a = Math.sin(ph + off), c = Math.max(0, Math.cos(ph + off)), paw = fr ? 'fp' + sd : 'hp' + sd, root = (fr ? 'fu' : 'hu') + sd; this.attach(root, fr ? 'chest' : 'hips'); const t = v[0].copy(J[paw]); t.z += a * st * wk; t.y += c * (.10 + .1 * run) * s * wk;
        if (fr) { t.z += lunge * .9 * s; t.y += Math.max(0, up - .08) * 1.6 * s; if (claw && sg) { t.y += claw * .55 * s; t.z += claw * .35 * s; } } else t.z += Math.min(0, lunge) * .1;
        if (dd) { const w = v[1].copy(J[paw]).sub(J.hips).multiplyScalar(.92).applyQuaternion(Q.hips).add(P.hips); t.lerp(w, dd); t.y = Math.max(.06 * s, t.y); }
        if (fr) this.limb(root, 'fl' + sd, paw, t, BACK, BACK, BACK); else { const hk = v[1].copy(J['hk' + sd]).sub(J[paw]); if (dd) hk.applyQuaternion(Q.hips); hk.z -= a * .05 * wk * s; hk.add(t); this.limb(root, 'hl' + sd, 'hk' + sd, hk, FWD, FWD, FWD); P[paw].copy(t); frame(v[2].copy(J[paw]).sub(J['hk' + sd]), FWD, hk.copy(t).sub(P['hk' + sd]), FWD, Q['hk' + sd]); }
        if (dd > .1) Q[paw].copy(Q.hips); else { E.set(c * .7 * wk, 0, 0); Q[paw].setFromEuler(E); }
      }
    }
    this.flush();
  }
  tip(out) { return this.world('head', out, this.tmp ??= new V3(0, -.03, .14 * this.size)); }
}
