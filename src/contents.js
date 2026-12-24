// The food itself: one deforming mesh for the pint, plus fruit, chunks and crumbs.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { info, toLin, volume, grams } from './ingredients.js';
import { AREA } from './timeline.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, x) => a + (b - a) * x;
export const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const N = (() => { const r = rng(7), a = new Float32Array(32 * 32 * 32); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  const g = (i, j, k) => N[((X + i) & 31) + 32 * ((Y + j) & 31) + 1024 * ((Z + k) & 31)];
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), x), mix(g(0, 1, 0), g(1, 1, 0), x), y), mix(mix(g(0, 0, 1), g(1, 0, 1), x), mix(g(0, 1, 1), g(1, 1, 1), x), y), z);
}
export const WEDGE_AT = 0.42, WEDGE = 1.9;
// Inside radius of the tub and of the blender jug at height y, less a hair so the food never touches the plastic.
export const TUB_R = 4.6, JUG_R = 5.15, DENT = [0.11, 0.42]; // DENT is where the scoop digs, in the turned pint's own frame
const tubWall = (y) => (y < 0.26 ? 4.38 + 0.22 * Math.max(0, y) / 0.26 : 4.6 + (0.1 * (y - 0.26)) / 8.1) - 0.03, jugWall = (y) => (y < 0.4 ? 4.95 + 0.2 * Math.max(0, y) / 0.4 : 5.15 + (0.2 * (y - 0.4)) / 16.2) - 0.04;

// Ripples are worked out per pixel, so their edges stay clean however coarse the mesh is.
export function foodMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), v3 = () => [0, 1, 2, 3].map(() => new THREE.Vector3());
  const u = (m.userData.u = { fMixed: { value: 0 }, fStreak: { value: v3() }, fStreakN: { value: 0 }, fBlend: { value: 1 }, fBlendCol: { value: v3() }, fBlendN: { value: 0 }, fTime: { value: 0 }, fSeed: { value: new THREE.Vector3() } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float crumb; varying float vCrumb; varying vec3 vFood;\nvoid main() {\n vFood = position; vCrumb = crumb;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vCrumb; varying vec3 vFood; uniform float fMixed, fStreakN, fBlend, fBlendN, fTime; uniform vec3 fStreak[4], fBlendCol[4], fSeed;
      float fh(vec3 p){ p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(mix(fh(i), fh(i+vec3(1,0,0)), f.x), mix(fh(i+vec3(0,1,0)), fh(i+vec3(1,1,0)), f.x), f.y), mix(mix(fh(i+vec3(0,0,1)), fh(i+vec3(1,0,1)), f.x), mix(fh(i+vec3(0,1,1)), fh(i+vec3(1,1,1)), f.x), f.y), f.z); }
      vec3 pick(vec3 c[4], float n, float t){ float k = min(floor(t * n), n - 1.); return k < .5 ? c[0] : k < 1.5 ? c[1] : k < 2.5 ? c[2] : c[3]; }
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      float fr = length(vFood.xz), ft = atan(vFood.x, vFood.z);
      if (fMixed > .01 && fStreakN > .5) {
        vec3 P = mat3(.76, .54, -.36, -.42, .83, .37, .5, -.13, .86) * vFood + fSeed; P += .7 * vec3(fn(P * .9 + 40.), fn(P * .9 + 52.), fn(P * .9 + 64.)); // turned and warped so no grid shows, and every recipe gets its own swirl
        float q = fn(P * .62 + 12.) + .28 * fn(P * 1.9 + 31.), wv = sin(ft + vFood.y * 2.1 + fr * 1.9 + q * 6.2 + fSeed.x), wide = .62 + .22 * fn(P * .8 + 7.);
        float st = smoothstep(wide - .06, wide + .2, wv) * fMixed * .92; vec3 sc = pick(fStreak, fStreakN, clamp((fn(P * .45 + 5.) - .5) * 1.6 + .5, 0., .999)); diffuseColor.rgb = mix(diffuseColor.rgb, sc * (.92 + .16 * fn(vFood * 3.)), st);
      }
      if (fBlendN > .5 && fBlend > .01 && fBlend < .99) { // cocoa and berry ribbons caught in the vortex
        float k = fn(vFood * vec3(.5, .35, .5) + 9.), w2 = sin(ft * 2. + fr * 1.3 - fTime * 9. + vFood.y * .9 + k * 5.), bs = smoothstep(.2, .55, w2) * smoothstep(0., .1, fBlend) * (1. - smoothstep(.45, .95, fBlend));
        diffuseColor.rgb = mix(diffuseColor.rgb, pick(fBlendCol, fBlendN, clamp((fn(vFood * .4 + 3.) - .5) * 1.8 + .5, 0., .999)), bs * .95);
      }
      if (vCrumb > .01) diffuseColor.rgb *= 1. + vCrumb * (.6 * fn(vFood * 5.) + .4 * fn(vFood * 12.) - .5) * .6;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .95, vCrumb);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - vCrumb;\n #endif');
  };
  m.customProgramCacheKey = () => 'food';
  m.userData.set = (s) => { u.fMixed.value = s.mixed || 0; u.fBlend.value = s.blend ?? 1; u.fTime.value = s.time || 0; const k = s.seed || 0; u.fSeed.value.set((k * 1.7) % 9, (k * 3.1) % 11, (k * 5.3) % 13); for (const [n, c, from] of [['fStreakN', 'fStreak', s.streaks], ['fBlendN', 'fBlendCol', s.blendCols]]) { const l = (from || []).slice(0, 4); u[n].value = l.length; l.forEach((x, i) => u[c].value[i].set(...x)); } };
  return m;
}

export class Pint {
  constructor(R = TUB_R, low = false) {
    this.wall = R > 4.9 ? jugWall : tubWall;
    const [NT, NR, NY, NL, CR] = low ? [64, 18, 26, 6, 4] : [128, 34, 54, 16, 14]; Object.assign(this, { R, NT, NR, NY, NL, CR });
    const nv = (NT + 1) * NR + (NT + 1) * NY + 2 * CR * NY, idx = [];
    this.pos = new Float32Array(nv * 3); this.col = new Float32Array(nv * 3);
    const grid = (o, cols, rows, flip) => { for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = o + j * cols + i, b = a + 1, c = a + cols, d = c + 1; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } };
    this.oTop = 0; this.oWall = (NT + 1) * NR; this.oCut = this.oWall + (NT + 1) * NY;
    grid(this.oTop, NT + 1, NR, true); grid(this.oWall, NT + 1, NY, false); grid(this.oCut, CR, NY, true); grid(this.oCut + CR * NY, CR, NY, false);
    const g = this.geo = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.crumb = new Float32Array(nv); g.setAttribute('crumb', new THREE.BufferAttribute(this.crumb, 1));
    this.mat = foodMaterial();
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  height(r, th, s) {
    const R = this.R; let y = s.level; const q = r / R;
    if (s.tilt) return Math.min(17, Math.max(-0.3, s.off - r * Math.sin(th) * Math.tan(s.tilt)));
    if (s.slant > 0.01) y += s.slant * r * Math.sin(th - 0.9) * 0.36;
    if (s.icy > 0.01) y += s.icy * (Math.abs(noise(r * 2.6 * Math.cos(th) + 30, 2, r * 2.6 * Math.sin(th) + 30) * 2 - 1) * 1.1 - 0.35);
    if (s.gummy > 0.01) y += s.gummy * (0.9 * Math.sin(r * 1.1 + 0.5) * (1 - q) + 0.35 * Math.sin(th * 3) * q * (1 - q) * 3);
    if (s.soupy > 0.01) y += s.soupy * (0.06 * Math.sin(r * 5 - s.time * 2.5) - s.level * 0.08);
    if (s.dent > 0.01) { const dx = r * Math.sin(th) - DENT[0], dz = r * Math.cos(th) - DENT[1], d = Math.sqrt(dx * dx + dz * dz); y -= s.dent * (1 - sm(0.8, 3.4, d)) * (3.7 + 0.35 * (noise(dx * 2 + 20, 7, dz * 2 + 20) - 0.5)); }
    if (s.mound > 0.01) y += s.mound * Math.exp(-r * r / 4.5) + s.mound * 0.18 * noise(r * 2 * Math.cos(th) + 9, 3, r * 2 * Math.sin(th) + 9) * (1 - q);
    if (s.vortex > 0.01) y += s.vortex * (q * q * 1.15 - 0.62 + 0.12 * Math.sin(th * 3 + r - s.time * 14));
    if (s.powdery > 0.01) y += s.powdery * (noise(r * 1.9 * Math.cos(th) + 20, 1, r * 1.9 * Math.sin(th) + 20) - 0.4) * 0.75 + s.powdery * 0.25 * noise(r * 5 * Math.cos(th) + 40, 5, r * 5 * Math.sin(th) + 40);
    if (s.swirl > 0.01) { const rid = Math.sin(r * 4.1 - th * 1 + 0.6 * noise(r * Math.cos(th) * 0.9 + 20, 3, r * Math.sin(th) * 0.9 + 20)); y += s.swirl * ((1 - q * q) * 1.0 + 0.17 * rid * sm(0, 0.12, q) * (1 - sm(0.86, 1, q))); }
    if (s.hole > 0.01) { const w = 0.3 * (noise(2 * Math.cos(th) + 9, r * 5, 2 * Math.sin(th) + 9) - 0.5); y = mix(y, mix(y, 0.35 + s.pool, s.hole), 1 - sm(1.75 + w, 2.25 + w, r)); }
    if (q > 0.92) y -= 0.16 * Math.max(s.frozen, s.cut) * ((q - 0.92) / 0.08) ** 2; // soft shoulder where the block meets the tub
    if (s.slant > 0.01) y = Math.min(y, 8.6); return Math.max(0.12, y);
  }
  // s: level, liquid, final, powder, frozen, cut ... all in linear RGB
  update(s) {
    const { pos: P, col: C, R, NT, NR, NY, NL, CR } = this, w = s.wedge * WEDGE, a0 = WEDGE_AT + w / 2, span = Math.PI * 2 - w, yCut = s.level * (1 - s.cut);
    this.mesh.visible = s.level > 0.05; if (!this.mesh.visible) return;
    const key = JSON.stringify({ ...s, time: s.vortex > 0.01 || s.soupy > 0.01 ? s.time : 0 }); if (key === this.key) return; this.key = key; this.mat.userData.set(s); // nothing moved
    const put = (n, r, th, y, top, low) => {
      r *= this.wall(y) / R; const x = r * Math.sin(th), z = r * Math.cos(th); P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z;
      const churned = s.cut > 0 && !low, pw = top && s.mound > 0.02 ? clamp(s.mound * 1.6 * Math.exp(-r * r / 7) + (noise(x * 2 + 9, 2, z * 2 + 9) - 0.6) * s.mound) : 0;
      let v = 1 + (noise(x * 1.1 + 9, y * 1.1, z * 1.1 + 9) - 0.5) * 0.07;
      if (churned) { v += s.powdery * (0.13 + (noise(x * 4 + 9, y * 4, z * 4 + 9) - 0.5) * 0.22); }
      this.crumb[n] = Math.max(Math.min(1, pw), churned ? s.powdery : 0);
      const pool = top && s.pool > 0.02 ? s.hole * (1 - sm(1.6, 1.95, r)) : 0;
      const ice = s.icy > 0.01 && churned ? s.icy * (0.25 + 0.75 * sm(0.52, 0.72, noise(x * 5 + 9, y * 5 + 9, z * 5 + 9))) : 0;
      const swirlMix = s.blend < 1 ? clamp(s.blend * 1.5 - 0.5 * noise(r * Math.cos(th + s.time * 2) * 0.5 + 20, y * 1.4, r * Math.sin(th + s.time * 2) * 0.5 + 20)) : 1;
      for (let k = 0; k < 3; k++) {
        let c = mix(s.liquid[k], s.final[k], swirlMix); c = mix(c, s.powder[k], pw);
        if (!churned) c = mix(c, [0.72, 0.86, 0.97][k], s.frozen * 0.03);
        c = mix(c * v, s.poolCol[k], pool); if (ice) c = mix(c, [0.8, 0.92, 1][k], ice * 0.75);
        C[n * 3 + k] = c;
      }
    };
    const ring = (j) => { const u = R * (j / (NR - 1)); if (NR < 30 || s.hole < 0.01) return u; const v = j < 9 ? (j * 1.65) / 9 : j < 24 ? 1.65 + (0.7 * (j - 9)) / 15 : 2.35 + ((R - 2.35) * (j - 24)) / (NR - 25); return mix(u, v, Math.min(1, s.hole)); }; // extra rings where the hole's wall is steep
    let n = 0;
    for (let j = 0; j < NR; j++) for (let i = 0; i <= NT; i++) { const r = ring(j), th = a0 + span * (i / NT); put(n++, r, th, this.height(r, th, s), true); }
    const part = s.cut > 0 && s.cut < 1, rows = (j, top, r, th) => { const lo = Math.max(0, Math.min(part ? yCut + 0.26 * (noise(r * Math.sin(th) * 2.2 + 19, 1, r * Math.cos(th) * 2.2 + 19) - 0.5) : yCut, top - 0.01)), g = part ? 0.05 : 0; return j < NL ? Math.max(0, lo - g) * (j / (NL - 1)) : mix(lo + g * (lo > 0.1), top, (j - NL) / (NY - NL - 1)); }; // the shaved front is ragged, not ruled
    for (let j = 0; j < NY; j++) for (let i = 0; i <= NT; i++) { const th = a0 + span * (i / NT); put(n++, R, th, rows(j, this.height(R, th, s), R, th), false, j < NL); }
    for (const th of [a0, a0 + span]) for (let j = 0; j < NY; j++) for (let i = 0; i < CR; i++) { const r = R * i / (CR - 1); put(n++, r, th, rows(j, this.height(r, th, s), r, th), false, j < NL); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = this.geo.attributes.crumb.needsUpdate = true; this.geo.computeVertexNormals(); this.tidy(w < 0.01);
    this.mat.roughness = mix(mix(0.28, 0.42, s.frozen), mix(0.52, 0.95, s.powdery), s.cut); this.mat.clearcoat = Math.max((1 - Math.max(s.cut, s.powdery)) * 0.5, s.soupy || 0, s.gummy || 0); if (s.soupy || s.gummy) this.mat.roughness = 0.2;
  }
  tidy(round) { // one shared normal at the centre, and none of the seam showing where the mesh meets itself
    const N = this.geo.attributes.normal, { NT, NR, NY } = this, v = new THREE.Vector3(), t = new THREE.Vector3(), W = NT + 1;
    v.set(0, 0, 0); for (let i = 0; i < W; i++) v.add(t.fromBufferAttribute(N, W + i)); v.normalize(); for (let i = 0; i < W; i++) N.setXYZ(i, v.x, v.y, v.z);
    if (round) for (let j = 1; j < NR + NY; j++) { const a = j < NR ? j * W : this.oWall + (j - NR) * W, b = a + NT; v.fromBufferAttribute(N, a).add(t.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    N.needsUpdate = true;
  }
}

// ---------- solid pieces
const GEO = {};
function shape(name) {
  if (GEO[name]) return GEO[name]; let g; const r = rng(3);
  if (name === 'ball') g = new THREE.SphereGeometry(1, 20, 14);
  else if (name === 'cluster') {
    const parts = [new THREE.IcosahedronGeometry(0.66, 1).scale(1, 1.05, 1)]; for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + 0.5) / 26, a = i * 2.39996, q = Math.sqrt(1 - y * y); const s = new THREE.IcosahedronGeometry(0.3, 1); s.translate(q * Math.cos(a) * 0.72, y * 0.82, q * Math.sin(a) * 0.72); parts.push(s); } g = mergeGeometries(parts);
  } else if (name === 'coin') g = new THREE.CylinderGeometry(1, 1, 0.5, 28);
  else if (name === 'chunk') g = new THREE.BoxGeometry(1.5, 0.7, 1.2);
  else if (name === 'sliver') g = new THREE.BoxGeometry(1.8, 0.12, 0.3);
  else if (name === 'flake') { g = new THREE.SphereGeometry(1, 12, 8); g.scale(1, 0.28, 0.75); }
  else { g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.7 + 0.5 * noise(p.getX(i) * 2 + 9, p.getY(i) * 2 + 9, p.getZ(i) * 2 + 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals(); }
  return (GEO[name] = g);
}
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1), q5 = new THREE.Quaternion(), q6 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3();

export class Pieces {
  constructor(add, film, seed, R = TUB_R) {
    const { ing, k, phase } = add, r = rng(seed + 11); Object.assign(this, { add, film, k, phase });
    const isMix = phase === 'mix', n = Math.max(3, Math.min(90, Math.round((k.count ? k.count * (k.g ? 1 : ing.amount) : grams(ing) / k.each) * (isMix && k.shape === 'cluster' ? 1.4 : 1))));
    this.mesh = new THREE.InstancedMesh(shape(k.shape), new THREE.MeshPhysicalMaterial({ roughness: k.shape === 'cluster' ? 0.3 : 0.7, clearcoat: k.shape === 'cluster' ? 0.4 : 0 }), n);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.rad = k.rad * (isMix && k.shape === 'cluster' ? 0.78 : 1);
    const cols = k.cols || [k.col], c = new THREE.Color(), baseLevel = film.startMl / AREA, pile = Math.max(1, volume(ing) / 0.6 / (Math.PI * 14));
    this.p = [];
    for (let i = 0; i < n; i++) {
      c.set(cols[Math.floor(r() * cols.length)]).multiplyScalar(0.85 + r() * 0.3); this.mesh.setColorAt(i, c);
      const a = r() * 6.283, f = (i + 0.5) / n, top = isMix && r() < 0.42;
      const rr = isMix ? 1.35 * Math.sqrt(r()) : (R - 0.1 - this.rad) * Math.sqrt(r());
      const sz = 0.8 + r() * 0.4, wall = r() < 0.6, er = top ? 0.5 + 3 * Math.sqrt(r()) : wall ? 4.6 : 3.4 * Math.sqrt(r()); // fruit by the wall just shows through it
      this.p.push({ a, rr, slot: isMix ? 0.7 + (baseLevel - 0.2) * Math.min(1, volume(ing) / 85) * f + (add.lift || 0) : pile * f, pile,
        t: mix(add.on, add.off, f), rot: [r() * 6, r() * 6, r() * 6], sz, skin: isMix && !top && wall, ea: r() * 6.283, er, ey: top ? -1 : 0.7 + r() * (baseLevel - 0.9), w: r() });
    }
    this.top = isMix ? 24 : 34; 
  }
  update(T, s, pint) {
    const { film } = this, base = this.phase === 'base'; let any = false;
    const b = base ? clamp((T - film.blendT) / 1.5) : 0, mx = base ? 0 : sm(film.mixT + 0.2, film.mixEnd - 0.4, T);
    for (let i = 0; i < this.p.length; i++) {
      const p = this.p[i], t = T - p.t; let sc = this.rad * p.sz, x = 0, y = 0, z = 0, a = p.a, r = p.rr;
      if (t < 0) sc = 0; else {
        any = true; const rest = base ? Math.max(p.slot + this.rad * 0.6, s.level + 0.35 - (p.pile - p.slot)) : p.slot;
        y = Math.max(rest, this.top - 60 * t * t); if (base) { a += b * (6 + 5 * p.w); sc *= 1 - sm(0.15, 1, b); y -= b * 1.5 * p.w; }
        else if (mx > 0) { const da = p.ea + 12.566; a = mix(p.a, da, mx); r = mix(p.rr, p.skin ? pint.wall(p.ey) - 0.05 : p.er, mx); const h = pint.height(r, a, s); y = mix(p.slot, p.ey < 0 ? h - 0.05 : Math.min(p.ey, h - 0.4), mx); sc *= mix(1, 0.82, mx); }
        x = r * Math.sin(a); z = r * Math.cos(a);
        if (s.wedge > 0.02 && y < s.level + 1.2) { let d = Math.atan2(Math.sin(a - WEDGE_AT), Math.cos(a - WEDGE_AT)); const k = sm(0, 0.25, Math.abs(d) - (s.wedge * WEDGE / 2 + 0.05)); sc *= base ? k : mix(1, k, Math.min(1, mx * 8)); }
      }
      if (s.dent > 0.3 && mx > 0) { const dx = x - DENT[0], dz = z - DENT[1]; if (dx * dx + dz * dz < 10 && y > s.level - 3) sc = 0; }
      const fall = t > 0 && t < 0.6 ? t * 7 : 4.2; e4.set(p.rot[0] + fall, p.rot[1], p.rot[2] + (mx > 0 ? mx * 5 : 0));
      q4.setFromEuler(e4); s4.setScalar(Math.max(sc, 1e-5)); if (p.skin && mx > 0) { q4.slerp(q5.setFromAxisAngle(UP, a).multiply(q6.setFromAxisAngle(FWD, p.rot[2])), mx); s4.z *= mix(1, 0.2, mx); } // fruit on the wall presses flat against it
      m4.compose(v4.set(x, y, z), q4, s4); this.mesh.setMatrixAt(i, m4);
    }
    this.mesh.visible = any; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.material.dispose(); this.mesh.dispose(); }
}
export const streaksFor = (r) => r.mix_in.map((i) => info(i)).filter((k) => k.shape === 'cluster' || k.liquid || k.fruit).map((k) => toLin(k.juice || k.col));
