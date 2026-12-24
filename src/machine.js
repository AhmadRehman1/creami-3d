// The NC300 (UK model) and its kit, in centimetres (40.5 H x 16.5 W x 27 D). Proportions measured from photos of a real one.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { cyl, box, slab, plan, prism, turned, solid, moulded, outline, roundRect, crease } from './shapes.js';
import { PLACE, FILL } from './timeline.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
export const MAT = {
  metal: std({ color: '#9b9d9f', metalness: 0.84, roughness: 0.35 }),
  chrome: std({ color: '#e3e3e6', metalness: 1, roughness: 0.14 }),
  black: std({ color: '#292a2e', roughness: 0.46 }),
  gloss: new THREE.MeshPhysicalMaterial({ color: '#17181b', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }),
  white: std({ color: '#f4f4f2', roughness: 0.4 }),
  grey: std({ color: '#a9adac', roughness: 0.5 }),
  steel: std({ color: '#c9ced3', metalness: 1, roughness: 0.24 }),
};
// Clear plastic: nearly invisible face-on, brighter at the edges and wherever it catches the light.
export function glass(color, opacity, { side = THREE.DoubleSide, edge = Math.min(1, opacity * 3 + 0.12), roughness = 0.07 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, side, depthWrite: false });
  m.onBeforeCompile = (s) => { s.uniforms.edgeA = { value: edge }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float edgeA;\nvoid main() {').replace('#include <opaque_fragment>', `
    float facing = abs(dot(normalize(normal), normalize(vViewPosition))), shine = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    diffuseColor.a = clamp(mix(edgeA, diffuseColor.a, smoothstep(0.02, 0.62, facing)) + 0.5 * smoothstep(0.25, 1.4, shine), 0., 1.);
    #include <opaque_fragment>`); };
  return m;
}

// Clear parts throw a light, dithered shadow so they look as if they rest on something.
export const veil = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); veil.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 3.) > .5) discard;'); };
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent, name = '') {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.name = name;
  m.castShadow = !mat.transparent; m.receiveShadow = !mat.transparent; if (mat.transparent && mat.isMeshPhysicalMaterial) { m.castShadow = true; m.customDepthMaterial = veil; } parent?.add(m); return m;
}
function canvasPlane(w, h, px, mat = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, ...mat }));
  return { m, c, g: c.getContext('2d'), tex };
}
const FONT = '"Bricolage", system-ui, sans-serif';

// Line icons for the control panel, each drawn about 60 units tall around 0,0.
const poly = (c, ...p) => { c.moveTo(...p[0]); for (const q of p.slice(1)) c.lineTo(...q); };
const ICON = {
  'ICE CREAM': (c) => { c.arc(0, -12, 17, Math.PI * 0.94, Math.PI * 0.06); poly(c, [-17, -6], [0, 32], [17, -6], [-17, -6]); },
  SORBET: (c) => { poly(c, [-22, 0], [22, 0], [15, 26], [-15, 26], [-22, 0]); c.moveTo(-15, 0); c.arc(0, 0, 15, Math.PI, 0); poly(c, [8, -13], [21, -30]); },
  'LIGHT ICE CREAM': (c) => { c.moveTo(0, -34); c.bezierCurveTo(4, -22, 18, -18, 16, -4); c.lineTo(-16, -4); c.bezierCurveTo(-18, -18, -6, -20, 0, -34); poly(c, [-16, -4], [0, 32], [16, -4]); },
  'SMOOTHIE BOWL': (c) => { c.moveTo(24, 0); c.arc(0, 0, 24, 0, Math.PI); c.lineTo(24, 0); poly(c, [-10, 26], [10, 26]); poly(c, [2, -4], [20, -30]); c.moveTo(-3, -4); c.arc(-9, -4, 6, 0, Math.PI, true); },
  GELATO: (c) => { c.moveTo(18, -14); c.bezierCurveTo(16, 8, -16, 8, -18, -14); c.lineTo(18, -14); c.moveTo(13, -14); c.arc(0, -15, 13, 0.05, Math.PI - 0.05, true); poly(c, [0, 3], [0, 26]); poly(c, [-12, 28], [12, 28]); },
  MILKSHAKE: (c) => { poly(c, [-14, -14], [14, -14], [9, 28], [-9, 28], [-14, -14]); poly(c, [2, -14], [8, -34], [17, -37]); },
  'MIX-IN': (c) => { c.moveTo(24, 2); c.arc(0, 2, 24, 0, Math.PI); c.lineTo(24, 2); c.rect(-15, -12, 11, 11); c.rect(0, -20, 11, 11); poly(c, [14, -1], [26, -26]); },
  'RE-SPIN': (c) => { c.arc(0, 0, 21, Math.PI * 0.68, Math.PI * 2.3); poly(c, [23, 17], [12.3, 17], [16, 6.5]); },
};

// ---------- machine body
export function makeMachine() {
  const g = new THREE.Group(), base = new THREE.Group(), head = new THREE.Group(), tower = new THREE.Group(), AX = PLACE.axis; g.add(base, tower, head);
  for (const [x, z] of [[-5.5, 8.5], [5.5, 8.5], [-6, -10], [6, -10]]) mesh(cyl(0.9, 0.9, 0.3, 24), MAT.black, x, 0.15, z, base, 'rubber foot');
  mesh(slab(15.6, -13.05, 13.05, 2.6, 7.79, 1.25, 0.1), MAT.black, 0, 0.12, 0, base, 'skirt');
  mesh(slab(16.5, -13.5, 13.5, 3, 8.24, 3.25, 0.26), MAT.metal, 0, 1.28, 0, base, 'metal band');
  mesh(slab(16.2, -13.35, 13.35, 2.9, 8.09, 0.45, 0.14), MAT.gloss, 0, 4.42, 0, base, 'top plate');
  mesh(slab(1.05, -0.85, 0.85, 0.5, 0.5, 0.95, 0.16), MAT.grey, -7.3, 4.8, AX - 3.3, base, 'bowl release button');
  const ink = canvasPlane(14.9, 14.9, 80, { depthWrite: false }), I = ink.g; ink.m.geometry = new THREE.RingGeometry(6.45, 7.45, 120); ink.m.rotation.x = -Math.PI / 2; ink.m.position.set(0, 4.885, AX); ink.m.name = 'printed notes'; base.add(ink.m); // wording curves round the bowl
  const arc = (deg, fn) => { I.save(); I.translate(596, 596); I.rotate((deg * Math.PI) / 180); I.translate(0, 560); fn(); I.restore(); }; I.fillStyle = I.strokeStyle = '#d9d9d6'; I.font = `600 25px ${FONT}`; I.textAlign = 'center'; I.textBaseline = 'middle'; I.lineWidth = 3;
  [...'HOLD AND TWIST TO RELEASE BOWL'].forEach((ch, i) => arc(80 - i * 1.55, () => I.fillText(ch, 0, 0))); arc(86, () => { I.beginPath(); poly(I, [10, 0], [-22, 0]); poly(I, [-14, -8], [-22, 0], [-14, 8]); I.stroke(); });
  arc(-48, () => { I.fillRect(-11, -4, 22, 17); I.beginPath(); I.arc(0, -4, 7, Math.PI, 0); poly(I, [-50, 4], [-20, 4]); poly(I, [20, 4], [50, 4]); poly(I, [41, -5], [50, 4], [41, 13]); I.stroke(); }); ink.tex.needsUpdate = true;

  mesh(slab(13.4, -13.2, -3.9, 2.2, 3.2, 17, 0.15), MAT.black, 0, 4.4, 0, tower, 'tower');
  mesh(mergeGeometries([-6.67, 6.67].flatMap((x) => [-9.98, -7.98].flatMap((z) => Array.from({ length: 19 }, (_, i) => new THREE.BoxGeometry(0.1, 0.24, 1.7).translate(x, 5.7 + 0.8 * i, z))))), std({ color: '#060607', roughness: 1 }), 0, 0, 0, tower, 'cooling slots');
  mesh(slab(8.75, -8, -3.72, 0.3, 0.3, 17, 0.08), MAT.black, 0, 4.4, 0, tower, 'tower front');

  mesh(slab(14, -13.3, -3.4, 2.4, 3.4, 1.1, 0.1), MAT.black, 0, 20.95, 0, head, 'neck'); mesh(slab(7.65, -6, AX + 3.83, 0.3, 3.82, 1.15, 0.12), MAT.gloss, 0, 20.9, 0, head, 'motor nose');
  mesh(turned([[0, 19.2], [0.2, 19.2], [0.48, 19.65], [0.48, 21.2]], { n: 6, crease: 0 }), MAT.chrome, 0, 0, AX, head, 'drive spindle'); mesh(solid([[0, 20.72], [0.72, 20.72], [0.8, 20.8], [0.8, 21.1], [0, 21.1]]), MAT.chrome, 0, 0, AX, head, 'spindle collar');
  mesh(slab(16.5, -13.5, 6.7, 3, 5, 18.35, 0.42), MAT.metal, 0, 21.9, 0, head, 'metal shell');
  mesh(slab(9.1, -13.3, 10.83, 1, 1, 17.05, 0.1), MAT.gloss, 0, 22.7, 0, head, 'black column'); mesh(slab(9.1, -13.3, 10.83, 1, 1, 0.76, 0.22), MAT.black, 0, 39.74, 0, head, 'column cap'); mesh(slab(8.96, -13.2, 10.76, 0.95, 0.95, 0.2, 0.02), std({ color: '#000000', roughness: 1 }), 0, 39.64, 0, head, 'cap seam');
  const lip = prism(plan(9.1, 6, 10.86, 0.5, 1.02), 0.9, 0.44, 8), lp = lip.attributes.position; for (let i = 0; i < lp.count; i++) { const k = 1 - Math.min(1, lp.getY(i) / 0.9); lp.setXYZ(i, lp.getX(i) * (1 - 0.07 * k), lp.getY(i), lp.getZ(i) - 0.34 * k); } mesh(crease(lip, 1), MAT.chrome, 0, 21.86, 0, head, 'chrome lip');

  const logo = canvasPlane(4.4, 1.5, 110); logo.m.position.set(0, 38.1, 10.86); logo.m.name = 'logo'; head.add(logo.m);
  logo.g.fillStyle = '#eceae7'; logo.g.font = `800 118px ${FONT}`; logo.g.textAlign = 'center'; logo.g.textBaseline = 'middle'; logo.g.fillText('NINJA', 242, 88, 400); logo.tex.needsUpdate = true;

  const PW = 6.4, PH = 12.9, K = 1.28; mesh(moulded(roundRect(PW + 0.3, PH + 0.3, 0.46), 0.16, 0.06), std({ color: '#3a3b40', roughness: 0.3 }), 0, 29.6, 10.83, head, 'panel frame');
  const p = canvasPlane(PW, PH, 100 * K); p.m.position.set(0, 29.6, 10.935); p.m.name = 'control panel'; head.add(p.m); p.g.scale((K * PW) / 6.5, (K * PH) / 13.2);
  let last = '';
  const panel = (s) => {
    const key = [s.power, s.prog, s.leds, s.install].join(); if (key === last) return; last = key;
    const c = p.g, on = s.power, W = 650, H = 1320; c.clearRect(0, 0, W, H); c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 34); c.clip();
    c.fillStyle = '#2b2927'; c.fillRect(0, 0, W, H); c.fillStyle = '#060607'; c.fillRect(0, 0, W, 197); c.fillRect(0, 1027, W, H - 1027); c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round';
    c.fillStyle = s.install ? '#ffffff' : '#3b3b3d'; c.beginPath(); c.arc(118, 98, 10, 0, 7); c.fill(); c.font = `650 23px ${FONT}`; c.fillStyle = s.install ? '#fff' : '#77777a'; c.fillText('INSTALL', 118, 138);
    for (let i = 0; i < 4; i++) { c.fillStyle = i < s.leds ? '#ffffff' : on ? '#4b4b4f' : '#2a2a2c'; c.beginPath(); c.roundRect(190 + i * 99, 92, 80, 12, 5); c.fill(); }
    c.strokeStyle = '#57534e'; c.lineWidth = 3; c.beginPath(); for (const a of [[[325, 238], [325, 786]], [[84, 412], [300, 412]], [[350, 412], [566, 412]], [[84, 612], [300, 612]], [[350, 612], [566, 612]], [[84, 812], [566, 812]]]) poly(c, ...a); c.stroke();
    const button = (name, lines, x, icon, text) => { const hot = s.prog === name, col = hot ? '#fff' : on ? (s.prog ? '#77736d' : '#e6e2dc') : '#57534e', mid = text + (lines.length - 1) * 18;
      if (hot) { c.fillStyle = '#e4572e'; c.beginPath(); c.roundRect(x - 118, icon - 50, 236, mid - icon + 50 + 30 + (lines.length - 1) * 18, 20); c.fill(); }
      c.strokeStyle = col; c.lineWidth = 4.2; c.save(); c.translate(x, icon); c.beginPath(); ICON[name](c); c.stroke(); c.restore(); c.fillStyle = col; c.font = `680 32px ${FONT}`; lines.forEach((t, i) => c.fillText(t, x, text + i * 36)); };
    button('ICE CREAM', ['ICE CREAM'], 186, 292, 366); button('SORBET', ['SORBET'], 462, 292, 366); button('LIGHT ICE CREAM', ['LIGHT', 'ICE CREAM'], 186, 470, 536); button('SMOOTHIE BOWL', ['SMOOTHIE', 'BOWL'], 462, 470, 536);
    button('GELATO', ['GELATO'], 186, 688, 762); button('MILKSHAKE', ['MILKSHAKE'], 462, 688, 762); button('MIX-IN', ['+ MIX-IN'], 325, 890, 962); button('RE-SPIN', ['RE-SPIN'], 462, 1140, 1210);
    c.strokeStyle = on ? '#ff5a3c' : '#5a2a22'; c.lineWidth = 8; c.beginPath(); c.arc(186, 1168, 66, 0, 7); c.stroke();
    c.strokeStyle = on ? '#fff' : '#666'; c.lineWidth = 7; c.beginPath(); c.arc(186, 1172, 25, -0.9, Math.PI + 0.9); c.moveTo(186, 1136); c.lineTo(186, 1168); c.stroke();
    p.tex.needsUpdate = true;
  };
  const platform = mesh(solid([[0, -3.9], [6.22, -3.9], [6.22, -0.2], [6.05, 0], [5.2, 0], [5.05, -0.14], [2.2, -0.14], [2.05, 0], [0, 0]]), MAT.black, 0, 0, AX, g, 'lifting platform'); // its top is at y = 0
  const shaft = mesh(cyl(0.4, 0.4, 1, 24), MAT.steel, 0, 0, AX, g, 'shaft');
  return { g, base, tower, head, panel, platform, shaft };
}

// ---------- outer bowl, its lid and the paddle
export function makeBowl() {
  const g = new THREE.Group();
  mesh(turned([[0, 0.02], [6, 0.02], [6.25, 0.3], [6.25, 1.6], [6.08, 1.7], [6.3, 10.6], [6.5, 10.66], [6.5, 11.1], [6.25, 11.1]]), glass('#dfe7ee', 0.1, { edge: 0.5 }), 0, 0, 0, g, 'bowl').renderOrder = 6;
  const grip = moulded(outline([6.3, 8.95], [9.9, 8.8], [11.25, 8.7, 11.3, 7.4], [11.24, 0.55], [11.2, 0.15, 10.85, 0.15], [9.6, 0.15], [9.25, 0.15, 9.22, 0.55], [9.05, 5.7], [8.9, 7.3, 7.6, 7.45], [6.3, 7.5]), 2.6, 0.24); grip.rotateY(-Math.PI / 2);
  mesh(grip, glass('#dfe5ea', 0.3, { side: THREE.FrontSide, edge: 0.85, roughness: 0.22 }), 0, 0, 0, g, 'bowl handle').renderOrder = 7;
  const cap = moulded(outline([6.95, 9.2], [9.95, 9.1], [11.6, 9, 11.62, 7.1], [11.6, 6.1], [11.32, 6.1], [11.34, 7.4], [11.28, 8.76, 9.92, 8.82], [6.95, 8.92]), 2.9, 0.1); cap.rotateY(-Math.PI / 2);
  mesh(cap, MAT.black, 0, 0, 0, g, 'handle thumb rest'); return g;
}
export function makeOuterLid() { // smoked black, with a raised drive hub. Its origin sits PLACE.rim above the bowl's
  const g = new THREE.Group(), smoke = glass('#0d0e11', 0.86, { edge: 0.97 }); smoke.depthWrite = true; // so its far side does not show through the top
  mesh(solid([[6.82, -1.95], [7, -1.95], [7.06, -1.85], [7.06, -0.02], [6.4, 0.27], [4.2, 0.27], [4.2, 0.1], [6.35, 0.1], [6.82, -0.12]]), smoke, 0, 0, 0, g, 'outer lid').renderOrder = 8;
  mesh(solid([[0, 0.12], [4.3, 0.12], [4.33, 0.2], [4.33, 1], [3.95, 1.2], [3.5, 1.2], [3.5, 1.34], [3.4, 1.43], [1.2, 1.38], [1.05, 1.26], [1, 0.7], [0, 0.7]]), MAT.black, 0, 0, 0, g, 'drive hub');
  const latch = mesh(moulded(outline([3.9, 0.2], [6.9, 0.2], [6.9, 0.42], [6.2, 0.72], [4.2, 1.02], [3.9, 1.02]), 1.6, 0.14), MAT.gloss, 0, 0, 0, g, 'paddle latch'); latch.rotation.y = 0.8;
  mesh(box(2.5, 1.8, 3, 0.3), MAT.gloss, 0, -1, 8.3, g, 'lid lock');
  const pill = mesh(moulded(roundRect(2.1, 1.1, 0.54), 0.5, 0.12), MAT.black, -1.3, -0.98, 8.42, g, 'lock button'); pill.rotation.y = -Math.PI / 2; const t = canvasPlane(1.7, 0.8, 120); t.m.position.set(-1.58, -0.98, 8.42); t.m.rotation.y = -Math.PI / 2; t.m.name = 'lock label'; g.add(t.m);
  const c = t.g; c.fillStyle = c.strokeStyle = '#f1efec'; c.font = `780 58px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('LID', 14, 50); c.fillRect(140, 44, 40, 32); c.lineWidth = 7; c.beginPath(); c.arc(160, 44, 13, Math.PI, 0); c.stroke(); t.tex.needsUpdate = true;
  return g;
}
export function makePaddle() { // four swept steel blades; the collar runs up into the lid's hub
  const g = new THREE.Group(); mesh(solid([[0, -0.24], [0.75, -0.24], [0.95, -0.1], [0.8, 0.42], [0, 0.42]]), MAT.steel, 0, 0, 0, g, 'paddle hub'); mesh(solid([[0, 0.38], [0.9, 0.38], [0.92, 0.5], [0.84, 1.3], [0.7, 1.45], [0.62, 1.95], [0, 1.95]]), MAT.black, 0, 0, 0, g, 'paddle collar');
  for (let i = 0; i < 4; i++) { // each blade's centre line is an arc of radius 6 through the hub, twisted flatter towards the tip
    const b = new THREE.BoxGeometry(1, 0.14, 1, 28, 1, 6), p = b.attributes.position;
    for (let n = 0; n < p.count; n++) { const t = 1 - (0.5 - p.getX(n)) ** 2, r = 0.5 + 3.62 * t, a = Math.asin(r / 12), w = p.getZ(n) * (1 - 0.2 * t) * (t > 0.86 ? Math.sqrt(Math.max(0.005, 1 - ((t - 0.86) / 0.1405) ** 2)) : 1), k = 0.55 - 0.3 * t, y = p.getY(n), u = w * Math.cos(k) - y * Math.sin(k), h = w * Math.sin(k) + y * Math.cos(k); p.setXYZ(n, r * Math.cos(a) - u * Math.sin(2 * a), h, r * Math.sin(a) + u * Math.cos(2 * a)); }
    mesh(crease(b, 0.6), MAT.steel, 0, 0, 0, g, 'blade').rotation.y = (i * Math.PI) / 2;
  }
  return g;
}

const RED = new THREE.Color('#e01818');
// ---------- the 473 ml tub
export function makeTub() {
  const g = new THREE.Group(), clear = glass('#e6f0f4', 0.08, { edge: 0.5 }); clear.shadowSide = THREE.BackSide; // so the near wall does not stripe the food
  mesh(turned([[0, 0.03], [4.38, 0.03], [4.6, 0.26], [4.7, 8.35], [4.8, 8.5], [5.02, 8.55], [5.05, 8.7], [5, 8.84], [4.8, 8.85], [4.62, 8.7]]), clear, 0, 0, 0, g, 'pint tub').renderOrder = 5;
  const lineMat = new THREE.MeshBasicMaterial({ color: '#2b3338', transparent: true, opacity: 0.6, depthWrite: false });
  const line = mesh(new THREE.TorusGeometry(4.715, 0.028, 6, 96), lineMat, 0, FILL, 0, g, 'max fill line'); line.rotation.x = Math.PI / 2; line.renderOrder = 5;
  const c = document.createElement('canvas'), H = 0.62; c.width = 2048; c.height = Math.round((2048 * H) / (Math.PI * 2 * 4.73)); const x = c.getContext('2d'); // same scale both ways, so the letters keep their shape
  x.fillStyle = '#20282c'; x.font = `700 35px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 4; i++) x.fillText('MAX FILL', 256 + i * 512, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const txt = mesh(cyl(4.73, 4.73, H, 96, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }), 0, FILL + 0.42, 0, g, 'max fill text'); txt.renderOrder = 5.2; txt.rotation.y = -Math.PI / 4;
  const frost = makeFrost(turned([[4.64, 0.26], [4.74, 8.35]]), true); frost.renderOrder = 5.5; frost.visible = false; g.add(frost);
  const warn = (k) => { lineMat.color.set('#2b3338').lerp(RED, k); lineMat.opacity = 0.6 + 0.4 * k; line.scale.set(1, 1, 1 + k * 6); txt.material.color.set('#ffffff').lerp(RED, k); };
  const lid = new THREE.Group(); // origin is TUB_LID above the tub's
  mesh(solid([[0, 0.34], [5.1, 0.34], [5.16, 0.2], [5.18, -0.55], [5.36, -0.55], [5.42, -0.45], [5.42, 0.5], [5.2, 0.74], [4.1, 0.74], [3.95, 0.6], [0, 0.6]]), std({ color: '#868a89', roughness: 0.55 }), 0, 0, 0, lid, 'pint lid');
  const t = canvasPlane(4.6, 1.5, 60); t.m.material = std({ map: t.tex, transparent: true, roughness: 0.6 }); t.m.rotation.x = -Math.PI / 2; t.m.position.y = 0.63; t.m.name = 'embossed name'; lid.add(t.m); t.g.fillStyle = '#6f7372'; t.g.font = `800 74px ${FONT}`; t.g.textAlign = 'center'; t.g.textBaseline = 'middle'; t.g.fillText('NINJA', 138, 48); t.tex.needsUpdate = true;
  return { g, lid, frost, warn };
}

// ---------- counter props
export function makeScale() {
  const g = new THREE.Group();
  mesh(slab(15, -7.25, 10.25, 1.6, 1.6, 1.5, 0.4), MAT.white, 0, 0.2, 0, g, 'scale body'); mesh(slab(13.6, -6.5, 9.5, 1.4, 1.4, 0.4, 0.1), MAT.black, 0, 0, 0, g, 'scale feet');
  mesh(solid([[0, 1.6], [5.4, 1.6], [5.4, 2.4], [6.75, 2.45], [6.95, 2.6], [6.95, 2.82], [6.8, 2.97], [0, 2.97]]), MAT.steel, 0, 0, 0, g, 'scale plate');
  const d = canvasPlane(6.4, 2.1, 80); d.m.rotation.x = -Math.PI / 2; d.m.position.set(0, 1.715, 8.5); d.m.name = 'scale display'; g.add(d.m);
  let last;
  return { g, show(s) { if (s === last) return; last = s; const c = d.g; c.clearRect(0, 0, 512, 168); c.fillStyle = '#12201c'; c.beginPath(); c.roundRect(0, 0, 512, 168, 24); c.fill(); c.fillStyle = '#9ff5cf'; c.font = `700 104px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 256, 92); d.tex.needsUpdate = true; } };
}
export function makeFreezer() {
  const g = new THREE.Group(), W = 23, H = 25, D = 19, w = std({ color: '#eef3f7', roughness: 0.42 }), inn = std({ color: '#d3e6f4', roughness: 0.6 }), FLOOR = 4.6, TOP = 20.4;
  const shell = roundRect(W, H, 1.7, -W / 2, 0); shell.holes.push(roundRect(W - 3.4, TOP - FLOOR, 0.9, -W / 2 + 1.7, FLOOR)); mesh(moulded(shell, D, 0.45, { curve: 10 }), w, 0, 0, 0, g, 'freezer cabinet');
  mesh(box(W - 2.4, TOP - FLOOR + 1, 0.8, 0.2), inn, 0, (TOP + FLOOR) / 2, -D / 2 + 1.2, g, 'freezer back');
  const door = new THREE.Group(), DH = 17.8, DW = W - 0.6; door.position.set(DW / 2, (TOP + FLOOR) / 2, D / 2 + 0.55); g.add(door); // hinged on the right, clear of the pint's path
  const frame = roundRect(DW, DH, 1.1, -DW, -DH / 2); frame.holes.push(roundRect(DW - 2.8, DH - 2.8, 0.7, 1.4 - DW, 1.4 - DH / 2)); mesh(moulded(frame, 0.95, 0.22, { curve: 8 }), w, 0, 0, 0, door, 'door frame');
  mesh(box(DW - 2.4, DH - 2.4, 0.24, 0.08), glass('#cfe6f5', 0.1, { side: THREE.FrontSide, edge: 0.4 }), -DW / 2, 0, 0, door, 'door glass').renderOrder = 10;
  mesh(moulded(outline([0, -3.6], [0.55, -3.6], [1.35, -3.6, 1.35, -2.8], [1.35, 2.8], [1.35, 3.6, 0.55, 3.6], [0, 3.6], [0, 3.05], [0.5, 3.05], [0.8, 3.05, 0.8, 2.7], [0.8, -2.7], [0.8, -3.05, 0.5, -3.05], [0, -3.05]), 0.62, 0.16, { curve: 8 }), MAT.steel, 0.7 - DW, 0, 0.42, door, 'door handle').rotation.y = -Math.PI / 2;
  const frost = makeFrost(new THREE.PlaneGeometry(DW - 2.8, DH - 2.8)); frost.position.set(-DW / 2, 0, 0.16); door.add(frost);
  const d = canvasPlane(12, 2.5, 60); d.m.position.set(0, (TOP + H) / 2, D / 2 + 0.012); d.m.name = 'freezer clock'; g.add(d.m);
  const light = new THREE.PointLight('#9fd4ff', 0, 40, 1.4); light.position.set(0, 18, 5); g.add(light);
  let last;
  return { g, door, light, frost, show(h) { const s = String(Math.round(h)).padStart(2, '0'); if (s === last) return; last = s; const c = d.g; c.clearRect(0, 0, 720, 150); c.fillStyle = '#1b4a78'; c.font = `700 92px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${s} h of 24`, 360, 80); d.tex.needsUpdate = true; } };
}
export function makeBlender() { // the jug's origin sits 10 above the base's, and the two meet in a cup
  const g = new THREE.Group(), jug = new THREE.Group();
  mesh(solid([[0, 0], [6.2, 0], [6.5, 0.25], [6.6, 0.8], [6.35, 3], [5.75, 7], [5.6, 7.9], [5.3, 8.35], [4.9, 8.5], [0, 8.5]]), MAT.black, 0, 0, 0, g, 'blender base'); mesh(turned([[6.3, 0], [6.68, 0.04], [6.72, 0.5], [6.6, 0.62]]), MAT.chrome, 0, 0, 0, g, 'base trim');
  const knob = new THREE.Group(); knob.position.set(0, 3.7, 6.12); knob.rotation.x = Math.PI / 2 - 0.15; g.add(knob); mesh(solid([[0, -0.6], [1.95, -0.6], [1.95, 0.08], [1.85, 0.16], [0, 0.16]]), MAT.gloss, 0, 0, 0, knob, 'dial plate'); mesh(solid([[0, 0], [1.42, 0], [1.42, 0.5], [1.28, 0.68], [0, 0.72]]), std({ color: '#e4572e', roughness: 0.35 }), 0, 0, 0, knob, 'dial'); mesh(box(0.2, 0.06, 0.8, 0.02), MAT.white, 0, 0.73, -0.7, knob, 'dial mark');
  const wall = turned([[0, 0.06], [4.95, 0.06], [5.15, 0.4], [5.35, 16.6], [5.5, 17]]), P = wall.attributes.position; // pull a pouring lip out of the rim
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.max(0, (y - 14) / 3) ** 1.6 * Math.exp(-((Math.atan2(z, -x) / 0.24) ** 2)); if (y > 14) P.setXYZ(i, x - 0.95 * k, y + 0.12 * k, z * (1 - 0.12 * k)); }
  mesh(crease(wall, 0.9), glass('#e2edf1', 0.13), 0, 0, 0, jug, 'blender jug').renderOrder = 5;
  mesh(solid([[0, -1.5], [5.15, -1.5], [5.45, -1.2], [5.5, 0.5], [5.42, 0.62], [5.26, 0.62], [5.2, 0.2], [5, -0.05], [0, -0.05]]), MAT.black, 0, 0, 0, jug, 'jug collar');
  mesh(solid([[5.24, 2.2], [5.56, 2.3], [5.6, 2.6], [5.68, 14.4], [5.62, 14.8], [5.36, 14.9]], { from: Math.PI / 2 - 0.2, sweep: 0.4, n: 14 }), MAT.black, 0, 0, 0, jug, 'handle mount');
  const path = new THREE.CatmullRomCurve3([[5.3, 13.6], [7, 13.9], [8.7, 13.3], [9.55, 11.6], [9.5, 8.6], [9.1, 5.9], [8.1, 4.1], [6.7, 3.4], [5.3, 3.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), grip = new THREE.TubeGeometry(path, 72, 0.72, 20); grip.scale(1, 1, 1.25); grip.computeVertexNormals(); mesh(crease(grip, 1), MAT.black, 0, 0, 0, jug, 'jug handle');
  const blades = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = mesh(box(2.6, 0.14, 0.7, 0.05), MAT.steel, 0, 0, 0, blades, 'jug blade'); m.geometry.translate(1.5, 0, 0); m.rotation.set(0, i * Math.PI / 2, i % 2 ? 0.45 : -0.1); } mesh(solid([[0, -0.9], [0.7, -0.9], [0.55, 0], [0.3, 0.25], [0, 0.25]]), MAT.steel, 0, 0, 0, blades, 'blade nut'); blades.position.y = 0.95; jug.add(blades);
  const lid = new THREE.Group(); mesh(solid([[0, -0.5], [5.1, -0.5], [5.2, 0.05], [5.72, 0.1], [5.8, 0.3], [5.75, 0.8], [5.5, 1], [0, 1]]), MAT.black, 0, 0, 0, lid, 'blender lid'); mesh(solid([[0, 0.9], [1.85, 0.9], [1.75, 1.7], [1.5, 1.95], [0, 1.95]]), MAT.grey, 0, 0, 0, lid, 'lid stopper');
  return { g, jug, blades, lid };
}

// Frost that creeps in from the edges as `amount` goes 0 to 1.
export function makeFrost(geo, vertical) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { amount: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform float amount;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p, float per){ vec2 i = floor(p), f = fract(p), j = i + 1.; i.x = mod(i.x, per); j.x = mod(j.x, per); f = f*f*(3.-2.*f); return mix(mix(h(i), h(vec2(j.x, i.y)), f.x), mix(h(vec2(i.x, j.y)), h(j), f.x), f.y); } // repeats every per, so it meets itself round the tub
      void main(){ vec2 p = u * ${vertical ? 'vec2(26., 9.)' : 'vec2(14.)'}; float per = ${vertical ? '26.' : '14.'}, f = n(p, per)*.5 + n(p*2., per*2.)*.27 + n(p*5., per*5.)*.23;
        float needles = pow(abs(sin(u.x*6.2832*${vertical ? '12.' : '7.'} + f*9.) * sin(p.y*3. - f*8.)), 3.);
        float d = ${vertical ? 'min(u.y, 1. - u.y)' : 'min(min(u.x, 1.-u.x), min(u.y, 1.-u.y))'};
        float a = smoothstep(0., .22, amount * .62 - d + (f - .5) * .42) * smoothstep(0., .08, amount);
        gl_FragColor = vec4(mix(vec3(.86,.94,1.), vec3(1.), needles), a * (.5 + .4 * f + .2 * needles)); }` });
  const x = new THREE.Mesh(geo, m); x.renderOrder = 11; x.name = 'frost'; return x;
}
export function makeWindow() {
  const g = new THREE.Group(), w = std({ color: '#fbfaf6', roughness: 0.5 }), W = 19, H = 23, p = canvasPlane(W, H, 24, { transparent: false }); p.m.position.z = -0.55; p.m.name = 'sky'; g.add(p.m);
  const frame = roundRect(W + 2.6, H + 2.6, 0.5); frame.holes.push(roundRect(W - 0.6, H - 0.6, 0.15)); mesh(moulded(frame, 1.8, 0.2, { curve: 5 }), w, 0, 0, 0.1, g, 'window frame');
  mesh(box(0.75, H, 0.9, 0.18), w, 0, 0, -0.05, g, 'glazing bar'); mesh(box(W, 0.75, 0.9, 0.18), w, 0, 1.5, -0.05, g, 'glazing bar'); mesh(box(W + 5, 1.1, 3.6, 0.3), w, 0, -H / 2 - 1.5, 1, g, 'window sill');
  const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = (c) => `rgb(${c})`; let last = -1;
  return { g, show(hours) { // starts at 6 pm
    const clock = (18 + hours) % 24, k = Math.round(clock * 12); if (k === last) return; last = k;
    const c = p.g, w = p.c.width, h = p.c.height, sun = Math.sin(((clock - 6) / 12) * Math.PI), day = Math.min(1, Math.max(0, sun * 2.4 + 0.35)), dusk = Math.max(0, 1 - Math.abs(sun) * 3.2);
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(mixc([18, 26, 66], [92, 176, 238], day))); gr.addColorStop(1, css(mixc(mixc([52, 62, 118], [196, 232, 250], day), [255, 158, 92], dusk))); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = `rgba(255,255,255,${0.9 * Math.max(0, 1 - day * 2.9)})`; for (let i = 0; i < 44; i++) c.fillRect((i * 97.3) % w, (i * 61.7) % (h * 0.72), i % 3 ? 2 : 4, i % 3 ? 2 : 4);
    const orb = (a, col, r) => { const x = w * (0.08 + 0.84 * a), y = h * (0.78 - 0.62 * Math.sin(a * Math.PI)); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (clock > 5.5 && clock < 18.5) orb((clock - 5.5) / 13, '#fff0a8', 38); else orb(((clock - 18.5 + 24) % 24) / 11, '#f3f1e4', 30);
    c.fillStyle = css(mixc([22, 34, 48], [92, 160, 92], day)); c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.86); c.quadraticCurveTo(w * 0.3, h * 0.74, w * 0.62, h * 0.87); c.quadraticCurveTo(w * 0.85, h * 0.93, w, h * 0.82); c.lineTo(w, h); c.fill(); p.tex.needsUpdate = true;
  } };
}
export function makeScoop() { // origin is the centre of the bowl's rim, which faces down
  const g = new THREE.Group(), arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [r * Math.cos(t), r * Math.sin(t)]; });
  mesh(solid([...arc(4.02, 0.01, Math.PI / 2, 26), ...arc(3.88, Math.PI / 2, 0.01, 26)]), MAT.steel, 0, 0, 0, g, 'scoop bowl');
  const grip = new THREE.Group(); grip.position.set(3.7, 1, 0); grip.rotation.z = -Math.PI / 2 + 0.2; g.add(grip);
  mesh(solid([[0, 0], [0.62, 0], [0.5, 1], [0.48, 3.4], [0, 3.4]]), MAT.steel, 0, 0, 0, grip, 'scoop neck'); mesh(solid([[0, 2.9], [0.72, 2.9], [0.86, 3.2], [0.74, 4.6], [0.98, 7.4], [1.02, 9.6], [0.86, 11.4], [0.55, 11.9], [0, 12]]), MAT.black, 0, 0, 0, grip, 'scoop handle'); return g;
}
export function makeCone() {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e0a75c'; x.fillRect(0, 0, 512, 512); x.lineWidth = 11;
  for (const [col, o] of [['#f0c07a', 5], ['#b27634', 0]]) { x.strokeStyle = col; for (let i = -512; i < 1024; i += 64) { x.beginPath(); x.moveTo(i + o, 0); x.lineTo(i + 512 + o, 512); x.moveTo(i + 512 + o, 0); x.lineTo(i + o, 512); x.stroke(); } }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  const r = (y) => 0.35 + ((y - 3) / 12) * 3.1, wafer = (R0, flip) => { const q = new THREE.CylinderGeometry(3.45 - R0, 0.35, 12, 96, 40, true), P = q.attributes.position, U = q.attributes.uv; for (let i = 0; i < P.count; i++) { const s = Math.hypot(P.getX(i), P.getZ(i)) / 0.25, a = U.getX(i) * Math.PI * 0.5; U.setXY(i, (s * Math.sin(a)) / 10.4, (s * Math.cos(a)) / 10.4); } return q; }; // the pattern is laid out flat, then rolled into the cone
  mesh(wafer(0), std({ map: tex, bumpMap: tex, bumpScale: 1.5, roughness: 0.8 }), 0, 9, 0, g, 'waffle cone'); const inside = mesh(wafer(0.16), std({ map: tex, roughness: 0.85, color: '#e8c79a', side: THREE.BackSide }), 0, 9, 0, g, 'cone inside'); inside.castShadow = false;
  const rim = mesh(new THREE.TorusGeometry(3.4, 0.21, 14, 72), std({ color: '#d99a4e', roughness: 0.8 }), 0, 15, 0, g, 'cone rim'); rim.rotation.x = Math.PI / 2;
  mesh(solid([[0, 0], [3.3, 0], [3.5, 0.15], [3.5, 0.45], [3.3, 0.6], [1.2, 0.85], [0.95, 1.15], [0.9, 2.2], [1.3, 3.2], [2.1, 5.2], [2.2, 5.75], [2.08, 5.95], [1.85, 5.95], [r(5.75) + 0.05, 5.7], [r(3) + 0.05, 3.02], [0, 2.98]]), MAT.white, 0, 0, 0, g, 'cone stand'); return g;
}
export function makeSpoon() { // origin is the middle of the bowl's rim, handle along +z
  const g = new THREE.Group(), prof = Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + (i / 14) * (Math.PI / 2); return [1.5 * Math.cos(a), 1.5 * Math.sin(a)]; });
  const b = solid([...prof, ...prof.map(([r, y]) => [r * 0.93, y * 0.86]).reverse()], { n: 48 }); b.scale(0.85, 0.42, 1.25); b.computeVertexNormals(); mesh(crease(b, 0.8), MAT.steel, 0, 0, 0, g, 'spoon bowl');
  const h = moulded(outline([-0.42, 1.55], [-0.2, 2.6, -0.2, 3.6], [-0.42, 11.4], [-0.46, 12.7, 0, 12.75], [0.46, 12.7, 0.42, 11.4], [0.2, 3.6], [0.2, 2.6, 0.42, 1.55]), 0.2, 0.06, { curve: 10, seg: 2 }); h.rotateX(Math.PI / 2); mesh(h, MAT.steel, 0, 0.0, 0, g, 'spoon handle').rotation.x = -0.05; return g;
}

// Pouring containers. Origin is the mouth; the body hangs off to the +x side and tips over.
export function makeContainer(k) {
  const g = new THREE.Group(), body = new THREE.Group(); let load, drop = 0; g.add(body);
  const fill = std({ color: k.col, roughness: k.powder ? 1 : 0.35 });
  if (k.look === 'bottle') {
    const s = k.slim ? 0.72 : 1, sc = (p) => p.map(([r, y]) => [r * s, y * s]), m = k.slim ? new THREE.MeshPhysicalMaterial({ color: k.col, roughness: 0.2, clearcoat: 1 }) : std({ color: '#fdfbf4', roughness: 0.35 });
    mesh(solid(sc([[0, -16.9], [3.1, -17], [3.6, -16.75], [3.8, -16.2], ...new THREE.SplineCurve([[3.8, -8.4], [3.79, -7.4], [3.66, -6.2], [3.3, -5], [2.7, -3.9], [2.05, -3.05], [1.62, -2.5], [1.5, -2.1]].map((q) => new THREE.Vector2(...q))).getPoints(26).map((q) => [q.x, q.y]), [1.5, -0.1], [1.42, 0], [1.3, 0], [1.24, -0.1], [1.24, -2.4], [0, -2.4]]), { crease: 0.8 }), m, 0, 0, 0, body, 'bottle');
    mesh(solid(sc([[1.45, -2.25], [1.68, -2.25], [1.74, -2.1], [1.74, -1.4], [1.68, -1.25], [1.45, -1.25]])), std({ color: k.cap, roughness: 0.4 }), 0, 0, 0, body, 'cap ring');
    mesh(solid(sc([[0, -0.75], [1.27, -0.75], [1.27, -0.65], [0, -0.65]])), fill, 0, 0, 0, body, 'bottle contents');
    mesh(solid(sc([[3.7, -14.4], [3.84, -14.4], [3.84, -9.2], [3.7, -9.2]])), std({ color: k.cap, roughness: 0.5 }), 0, 0, 0, body, 'bottle label');
  } else if (k.look === 'mug') {
    const m = std({ color: '#e4572e', roughness: 0.35 }); mesh(solid([[0, -7], [2.7, -7], [3.15, -6.8], [3.36, -6.2], [3.6, -0.15], [3.54, 0], [3.42, 0], [3.34, -0.12], [3.1, -6.1], [2.7, -6.55], [0, -6.6]]), m, 3.4, 0, 0, body, 'mug');
    const h = mesh(new THREE.TorusGeometry(1.75, 0.4, 14, 36, Math.PI * 1.08), m, 6.72, -3.4, 0, body, 'mug handle'); h.rotation.z = -Math.PI / 2 - Math.PI * 0.04; load = mesh(solid([[0, -1.3], [3.26, -1.3], [3.3, -0.9], [0, -0.9]]), fill, 3.4, 0, 0, body, 'mug contents'); drop = 5;
  } else if (k.look === 'tub') {
    mesh(solid([[0, -8], [3.15, -8], [3.4, -7.75], [4.1, -0.45], [4.3, -0.4], [4.32, -0.05], [4.22, 0], [3.98, 0], [3.9, -0.1], [3.25, -7.5], [0, -7.6]]), std({ color: '#3f7fc4', roughness: 0.4 }), 4, 0, 0, body, 'yoghurt tub'); load = mesh(solid([[0, -1.4], [3.78, -1.4], [3.84, -0.75], [3.4, -0.62], [0, -0.55]]), fill, 4, 0, 0, body, 'yoghurt'); drop = 6.1;
  } else if (k.look === 'scoop') {
    const m = std({ color: '#2e5fd0', roughness: 0.4 }); mesh(solid([[0, -4.2], [1.9, -4.2], [2.12, -4], [2.5, -0.1], [2.42, 0], [2.32, 0], [2.24, -0.1], [1.95, -3.8], [0, -3.9]]), m, 2.4, 0, 0, body, 'whey scoop'); load = mesh(solid([[0, -1.1], [2.15, -1.1], [2.2, -0.45], [1.2, -0.12], [0, -0.05]]), fill, 2.4, 0, 0, body, 'powder'); drop = 2.7;
    const h = moulded(outline([0, -0.6], [6.4, -0.45], [6.95, -0.45, 6.95, 0], [6.95, 0.45, 6.4, 0.45], [0, 0.6]), 0.42, 0.12, { curve: 10, seg: 3 }); h.rotateX(Math.PI / 2); mesh(h, m, 4.72, -0.42, 0, body, 'scoop handle');
  } else {
    const s = makeSpoon(); s.rotation.y = Math.PI / 2; s.position.x = 1.6; body.add(s); const p = mesh(new THREE.SphereGeometry(1.15, 28, 16), fill, 1.6, -0.05, 0, body, 'spoonful'); load = p; p.userData.full = [1.45, k.liquid ? 0.3 : 0.5, 0.98];
  }
  const empty = (x) => { if (!load) return; const f = load.userData.full; if (f) load.scale.set(...f.map((v) => v * (1 - 0.92 * x))); else { load.position.y = -drop * x; load.scale.set(1 - 0.13 * x, 1, 1 - 0.13 * x); } }; empty(0); // 0 is full, 1 is poured out
  return { g, body, empty };
}
