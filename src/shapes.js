// Shape builders for the machine and props. Every solid comes out closed, wound outwards and smoothly shaded.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

export const cyl = (a, b, h, n = 64, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const box = (w, h, d, r = 0.4) => new RoundedBoxGeometry(w, h, d, 4, r);

function build(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// A rounded rectangle seen from above, as points with outward normals. Front is +z.
export function plan(w, zBack, zFront, rBack, rFront, n = 14) {
  const out = [], x = w / 2;
  for (const [cx, cz, r, from] of [[x - rFront, zFront - rFront, rFront, 0], [rFront - x, zFront - rFront, rFront, 1], [rBack - x, zBack + rBack, rBack, 2], [x - rBack, zBack + rBack, rBack, 3]])
    for (let i = 0; i <= n; i++) { const a = (from + i / n) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); out.push([cx + r * c, cz + r * s, c, s]); }
  return out;
}
// Stands a plan up to height h with its top and bottom edges rounded over by f.
export function prism(points, h, f = 0.18, seg = 5) {
  const rings = [], pos = [], nor = [], uv = [], idx = [], n = points.length;
  for (let j = 0; j <= seg; j++) { const a = (1 - j / seg) * Math.PI / 2; rings.push([f - f * Math.cos(a), f - f * Math.sin(a), Math.cos(a), -Math.sin(a)]); }
  for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI / 2; rings.push([f - f * Math.cos(a), h - f + f * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  rings.forEach(([inset, y, c, s], j) => { for (let i = 0; i <= n; i++) { const [x, z, nx, nz] = points[i % n]; pos.push(x - nx * inset, y, z - nz * inset); nor.push(nx * c, s, nz * c); uv.push(i / n, y / h); if (j && i < n) { const p = (j - 1) * (n + 1) + i, q = p + 1, r = p + n + 1; idx.push(p, r, q, q, r, r + 1); } } });
  for (const [ring, up] of [[0, -1], [rings.length - 1, 1]]) { // flat caps
    const c = pos.length / 3, y = rings[ring][1]; let mx = 0, mz = 0; for (const p of points) { mx += p[0] / n; mz += p[1] / n; }
    pos.push(mx, y, mz); nor.push(0, up, 0); uv.push(0.5, 0.5); const o = ring * (n + 1);
    for (let i = 0; i < n; i++) up > 0 ? idx.push(c, o + i + 1, o + i) : idx.push(c, o + i, o + i + 1);
  }
  return build(pos, nor, uv, idx);
}
export const slab = (w, zBack, zFront, rBack, rFront, h, f) => prism(plan(w, zBack, zFront, rBack, rFront), h, f);

// Spins a profile of [radius, height] points round the y axis. Corners sharper than `crease` stay crisp.
export function turned(pts, { n = 96, crease = 0.62, from = 0, sweep = Math.PI * 2, closed = false } = {}) {
  let p = pts.map((q) => [...q]);
  if (closed) { let a = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; }); if (a < 0) p.reverse(); p.push(p[0]); } // always wind the skin outwards
  p = p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 1e-6);
  const m = p.length - 1, N = [], cut = Math.cos(crease), pos = [], nor = [], uv = [], idx = [], len = [0];
  for (let k = 0; k < m; k++) { const dr = p[k + 1][0] - p[k][0], dy = p[k + 1][1] - p[k][1], l = Math.hypot(dr, dy); N.push([dy / l, -dr / l]); len.push(len[k] + l); }
  const blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < cut) return null; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let k = 0; k < m; k++) {
    if (p[k][0] < 1e-6 && p[k + 1][0] < 1e-6) continue; // on the axis
    const s = blend(closed || k ? N[(k + m - 1) % m] : null, N[k]) || N[k], e = blend(N[k], closed || k < m - 1 ? N[(k + 1) % m] : null) || N[k], o = pos.length / 3;
    for (const [q, w, t] of [[p[k], s, len[k]], [p[k + 1], e, len[k + 1]]]) for (let i = 0; i <= n; i++) { const a = from + (sweep * i) / n, S = Math.sin(a), C = Math.cos(a); pos.push(q[0] * S, q[1], q[0] * C); nor.push(w[0] * S, w[1], w[0] * C); uv.push(i / n, t / len[m]); }
    for (let i = 0; i < n; i++) { const a = o + i, b = a + 1, c = a + n + 1, d = c + 1; if (p[k][0] > 1e-6) idx.push(a, b, c); if (p[k + 1][0] > 1e-6) idx.push(b, d, c); }
  }
  if (closed && sweep < 6.28) { // close off the two ends of a part turn
    const ring = p.slice(0, -1).map((q) => new THREE.Vector2(...q)), tri = THREE.ShapeUtils.triangulateShape(ring, []);
    for (const [a, sg] of [[from, -1], [from + sweep, 1]]) { const S = Math.sin(a), C = Math.cos(a), o = pos.length / 3; for (const q of ring) { pos.push(q.x * S, q.y, q.x * C); nor.push(sg * C, 0, -sg * S); uv.push(0, 0); } for (const [u, v, w] of tri) sg < 0 ? idx.push(o + u, o + v, o + w) : idx.push(o + u, o + w, o + v); }
  }
  return build(pos, nor, uv, idx);
}
export const solid = (pts, o = {}) => turned(pts, { ...o, closed: true });

// Smooth shading across soft corners, crisp across hard ones. Slivers borrow their neighbours' shading. Bigger faces count for more, so flats stay flat.
export function crease(geo, angle = 0.7) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, near = new Map(), F = [], cut = Math.cos(angle), v = [0, 1, 2].map(() => new THREE.Vector3()), key = (i) => `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`;
  for (let t = 0; t < P.count / 3; t++) {
    v.forEach((q, k) => q.fromBufferAttribute(P, t * 3 + k)); const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), a = n.length(); F.push({ n: a > 1e-9 ? n.divideScalar(a) : n.set(0, 0, 0), a });
    for (let k = 0; k < 3; k++) { const h = key(t * 3 + k); if (!near.has(h)) near.set(h, []); near.get(h).push(t); }
  }
  const N = new Float32Array(P.count * 3), s = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const f = F[(i / 3) | 0]; s.set(0, 0, 0); for (const t of near.get(key(i))) if (f.a < 1e-4 || F[t].n.dot(f.n) > cut) s.addScaledVector(F[t].n, F[t].a); (s.lengthSq() > 1e-12 ? s.normalize() : s.copy(f.n)).toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// A flat outline given thickness and soft edges, like an injection-moulded part. Centred on z.
export function moulded(shape, depth, f = 0.2, { curve = 20, seg = 5, angle = 0.7 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * f, bevelEnabled: true, bevelSize: f, bevelOffset: -f, bevelThickness: f, bevelSegments: seg, curveSegments: curve }); g.translate(0, 0, f - depth / 2); return crease(g, angle);
}
export function outline(start, ...steps) { // [x, y] lines, [cx, cy, x, y] curves
  const s = new THREE.Shape(); s.moveTo(...start); for (const p of steps) p.length === 2 ? s.lineTo(...p) : s.quadraticCurveTo(...p); return s;
}
export function roundRect(w, h, r, x = -w / 2, y = -h / 2, n = 10) { // plain points with none repeated, so holes cut cleanly
  const p = []; for (const [cx, cy, q] of [[x + w - r, y + r, 3], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2]]) for (let i = 0; i <= n; i++) { const a = ((q + i / n) * Math.PI) / 2; p.push(new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
  return new THREE.Shape(p);
}
