// How each ingredient id in creami-data.json looks and behaves.
// tint = how strongly it colours the mix; ml = volume per unit; look = how it is added.
const f = (o) => o;
export const ING = {
  milk:        f({ col: '#fbf6e8', tint: 1,   ml: 0.97, look: 'bottle', cap: '#2f9e57' }),
  coffee:      f({ col: '#3a1d0e', tint: 1.7, ml: 1,    look: 'mug' }),
  syrup:       f({ col: '#d8952a', tint: 1.6, ml: 1,    look: 'bottle', cap: '#1d1d1f', slim: true }),
  lemonjuice:  f({ col: '#f3e88a', tint: 1,   ml: 1,    look: 'spoon', liquid: true }),
  yoghurt:     f({ col: '#fffdf6', tint: 1,   ml: 0.95, look: 'tub', liquid: true }),
  pb:          f({ col: '#b67a35', tint: 2.6, ml: 0.95, look: 'spoon', liquid: true }),
  whey:        f({ col: '#f1dfb4', tint: 2,   ml: 0.75, look: 'scoop', powder: true }),
  cocoa:       f({ col: '#43200f', tint: 75,  ml: 0.7,  look: 'spoon', powder: true }),
  xanthan:     f({ col: '#f4eedd', tint: 1,   ml: 0.6,  look: 'spoon', powder: true }),
  salt:        f({ col: '#ffffff', tint: 0,   ml: 0.3,  look: 'spoon', powder: true, g: 0.5 }),
  cinnamon:    f({ col: '#96501f', tint: 9,   ml: 1.5,  look: 'spoon', powder: true, g: 2.6 }),
  oats:        f({ col: '#dcc494', tint: 2,   ml: 0.8,  look: 'pieces', shape: 'flake', each: 0.35, rad: 0.32 }),
  banana:      f({ col: '#f3e3a4', tint: 1.6, ml: 1,    look: 'pieces', shape: 'coin', each: 9, rad: 1.25 }),
  raspberries: f({ col: '#c2183f', tint: 2.2, ml: 1,    look: 'pieces', shape: 'cluster', each: 3.4, rad: 0.85 }),
  berries:     f({ juice: '#a3266b', col: '#6d1a48', tint: 2.3, ml: 1,    look: 'pieces', shape: 'cluster', each: 2.8, rad: 0.8, cols: ['#2c2b58', '#3a1230', '#b3163a', '#35346a'] }),
  lemonzest:   f({ col: '#f4d020', tint: 8,   ml: 3,    look: 'pieces', shape: 'sliver', count: 26, rad: 0.4, g: 3 }),
  orangezest:  f({ col: '#f08a1c', tint: 8,   ml: 3,    look: 'pieces', shape: 'sliver', count: 26, rad: 0.4, g: 3 }),
  darkchoc:    f({ col: '#2e1710', tint: 0,   ml: 0.8,  look: 'pieces', shape: 'chunk', each: 0.6, rad: 0.42 }),
  digestive:   f({ col: '#c98f4c', tint: 0,   ml: 14,   look: 'pieces', shape: 'crumb', count: 24, rad: 0.55 }),
  biscoff:     f({ col: '#a8602b', tint: 0,   ml: 8,    look: 'pieces', shape: 'crumb', count: 15, rad: 0.55 }),
  oreo:        f({ col: '#221a18', tint: 0,   ml: 11,   look: 'pieces', shape: 'crumb', count: 19, rad: 0.55, cols: ['#221a18', '#221a18', '#f6f0e6', '#2b2220'] }),
  skimmed:     f({ col: '#f9f7f0', tint: 1,   ml: 0.97, look: 'bottle', cap: '#d23b3b' }),
  whole:       f({ col: '#fdf6e2', tint: 1,   ml: 0.97, look: 'bottle', cap: '#2f62c4' }),
  almond:      f({ col: '#efe5d3', tint: 1,   ml: 1,    look: 'bottle', cap: '#a8743c' }),
  proteinmilk: f({ col: '#fbf6ea', tint: 1,   ml: 0.97, look: 'bottle', cap: '#1d1d1f' }),
  casein:      f({ col: '#f3e6c6', tint: 2,   ml: 0.75, look: 'scoop', powder: true }),
  matcha:      f({ col: '#6f9a35', tint: 16,  ml: 0.8,  look: 'spoon', powder: true }),
  allulose:    f({ col: '#ffffff', tint: 0,   ml: 0.6,  look: 'spoon', powder: true }),
  sugar:       f({ col: '#ffffff', tint: 0,   ml: 0.6,  look: 'spoon', powder: true }),
  honey:       f({ col: '#dd9a1f', tint: 1.6, ml: 0.7,  look: 'spoon', liquid: true }),
  vanilla:     f({ col: '#6b3a1a', tint: 1,   ml: 1,    look: 'spoon', liquid: true }),
  strawberries:f({ col: '#de3340', tint: 1.8, ml: 1,    look: 'pieces', shape: 'crumb', each: 6, rad: 1, fruit: true }),
  blueberries: f({ juice: '#6a3a9e', col: '#34366e', tint: 2.3, ml: 1,    look: 'pieces', shape: 'ball', each: 1.6, rad: 0.62, fruit: true }),
  mango:       f({ col: '#f7a823', tint: 2,   ml: 1,    look: 'pieces', shape: 'chunk', each: 7, rad: 0.85, fruit: true }),
};
// name, unit, kcal per unit, protein per unit, usual amount, step, group.
// Checked against the guide: totals land within 25 kcal and 2 g protein on all 30 recipes.
export const CAT = {
  milk: ['Semi-skimmed milk', 'g', 0.47, 0.036, 380, 10, 'Bases'], yoghurt: ['0% Greek yoghurt or skyr', 'g', 0.57, 0.105, 100, 10, 'Bases'],
  proteinmilk: ['Filtered protein milk', 'g', 0.43, 0.052, 380, 10, 'Bases'], skimmed: ['Skimmed milk', 'g', 0.35, 0.035, 380, 10, 'Bases'],
  whole: ['Whole milk', 'g', 0.64, 0.034, 380, 10, 'Bases'], almond: ['Unsweetened almond milk', 'g', 0.18, 0.007, 380, 10, 'Bases'], coffee: ['Cooled strong coffee', 'ml', 0.01, 0, 80, 10, 'Bases'],
  whey: ['Vanilla Impact Whey', 'g', 3.8, 0.7, 30, 5, 'Powders'], casein: ['Casein powder', 'g', 3.65, 0.78, 10, 5, 'Powders'], cocoa: ['Cocoa powder (unsweetened)', 'g', 3.3, 0.2, 10, 1, 'Powders'],
  matcha: ['Matcha', 'g', 3.2, 0.3, 4, 1, 'Powders'], xanthan: ['Xanthan gum', 'g', 0, 0, 0.7, 0.1, 'Powders'], oats: ['Oats', 'g', 3.7, 0.12, 20, 5, 'Powders'],
  cinnamon: ['Ground cinnamon', 'tsp', 6, 0.1, 1, 0.5, 'Powders'], salt: ['Salt', 'pinch', 0, 0, 1, 1, 'Powders'],
  syrup: ['MyProtein Sugar-Free Golden Syrup', 'ml', 0.01, 0, 15, 5, 'Sweet'], honey: ['Honey', 'g', 3.2, 0, 10, 5, 'Sweet'], sugar: ['Sugar', 'g', 4, 0, 15, 5, 'Sweet'], allulose: ['Allulose', 'g', 0.2, 0, 15, 5, 'Sweet'], vanilla: ['Vanilla extract', 'ml', 2.9, 0, 5, 1, 'Sweet'],
  raspberries: ['Frozen raspberries', 'g', 0.4, 0.012, 60, 10, 'Fruit'], berries: ['Frozen mixed berries', 'g', 0.35, 0.008, 80, 10, 'Fruit'], strawberries: ['Frozen strawberries', 'g', 0.33, 0.007, 80, 10, 'Fruit'],
  blueberries: ['Frozen blueberries', 'g', 0.55, 0.008, 60, 10, 'Fruit'], mango: ['Frozen mango', 'g', 0.62, 0.007, 80, 10, 'Fruit'], banana: ['Ripe banana', 'g', 0.88, 0.011, 80, 10, 'Fruit'],
  lemonjuice: ['Lemon juice', 'ml', 0.25, 0, 15, 5, 'Fruit'], lemonzest: ['Lemon zest', 'lemon', 2, 0, 1, 1, 'Fruit'], orangezest: ['Orange zest', 'orange', 4, 0, 1, 1, 'Fruit'],
  pb: ['MyProtein All-Natural Peanut Butter', 'g', 6.28, 0.28, 15, 5, 'Treats'], darkchoc: ['Dark chocolate', 'g', 5.9, 0.1, 10, 5, 'Treats'], oreo: ['Oreo', 'biscuit', 53, 0.6, 2, 1, 'Treats'],
  biscoff: ['Biscoff biscuit', 'biscuit', 31, 0.4, 2, 1, 'Treats'], digestive: ['Digestive biscuit', 'biscuit', 70, 1, 1, 1, 'Treats'],
};
export const make = (id, amount) => ({ id, name: CAT[id][0], amount: amount ?? CAT[id][4], unit: CAT[id][1], optional: false });
export function totals(list) {
  let kcal = 0, protein = 0; const unknown = [];
  for (const i of list) { const c = CAT[i.id]; if (!c) { unknown.push(i.name); continue; } kcal += c[2] * i.amount; protein += c[3] * i.amount; }
  return { kcal: Math.round(kcal), protein: Math.round(protein), unknown };
}
// Anything added to the JSON later that isn't listed above still works, as a plain powder.
export const info = (i) => ING[i.id] || { col: '#e8dcc0', tint: 1, ml: 0.8, look: 'spoon', powder: true };
export const grams = (i) => i.amount * (info(i).g || 1);
export const volume = (i) => i.amount * info(i).ml;

export const toLin = (hex) => [1, 3, 5].map((k) => { const c = parseInt(hex.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const linCss = (c) => '#' + c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');

// Pigment-style mixing: weighted average of log reflectance.
export function mixColour(list) {
  let w = 0; const s = [0, 0, 0];
  for (const i of list) {
    const k = grams(i) * info(i).tint, c = toLin(info(i).col);
    w += k; for (let n = 0; n < 3; n++) s[n] += k * Math.log(Math.max(c[n], 0.006));
  }
  return w ? s.map((v) => Math.exp(v / w)) : toLin('#fbf6e8');
}

// Backdrop follows the leading flavour in the pint.
const BACK = [['oreo', '#8db7dc'], ['orangezest', '#f7974a'], ['lemonzest', '#f6d94f'], ['raspberries', '#f5a3b4'], ['strawberries', '#f79a9a'], ['berries', '#bba7ea'], ['blueberries', '#a9b4ee'], ['mango', '#f9c04d'], ['matcha', '#b5d07f'], ['biscoff', '#eda268'], ['pb', '#f3bd4f'], ['coffee', '#d9ae8c'], ['cinnamon', '#ea9a6c'], ['cocoa', '#f2a58c'], ['yoghurt', '#9ccbe8']];
export function backdrop(r) {
  const ids = [...r.mix_in, ...r.base].map((i) => i.id);
  return (BACK.find(([id]) => ids.includes(id)) || [0, '#86d0bb'])[1];
}
