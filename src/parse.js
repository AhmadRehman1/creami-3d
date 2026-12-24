// Turns pasted recipe text into the same shape as creami-data.json.
import { CAT, make, totals } from './ingredients.js';

const ALIAS = {
  proteinmilk: ['fairlife', 'arla protein', 'protein milk', 'filtered milk', 'cravendale', 'ultra filtered milk', 'ultra-filtered milk'], almond: ['almond milk', 'oat milk', 'coconut milk', 'soy milk', 'soya milk'],
  skimmed: ['skimmed milk', 'skim milk', 'fat free milk'], whole: ['whole milk', 'full fat milk'], milk: ['semi-skimmed milk', 'semi skimmed milk', 'semi-skimmed', 'semi skimmed', '2% milk', 'milk'],
  yoghurt: ['greek yoghurt', 'greek yogurt', 'yoghurt', 'yogurt', 'skyr'], coffee: ['espresso', 'coffee'], casein: ['casein'], whey: ['protein powder', 'impact whey', 'vanilla protein', 'chocolate protein', 'whey', 'protein'],
  cocoa: ['cocoa powder', 'cacao powder', 'cocoa', 'cacao'], matcha: ['matcha'], xanthan: ['xanthan gum', 'xantham gum', 'xanthan', 'xantham', 'guar gum'], oats: ['oats', 'oatmeal'], cinnamon: ['cinnamon'], salt: ['salt'],
  syrup: ['sugar-free golden syrup', 'sugar free golden syrup', 'golden syrup', 'sugar-free syrup', 'sugar free syrup', 'syrup'], honey: ['honey', 'maple syrup', 'agave syrup', 'agave'], sugar: ['sugar'], allulose: ['allulose', 'sweetener', 'erythritol'], vanilla: ['vanilla extract', 'vanilla essence', 'vanilla'],
  raspberries: ['raspberries', 'raspberry'], strawberries: ['strawberries', 'strawberry'], blueberries: ['blueberries', 'blueberry'], berries: ['mixed berries', 'berries', 'berry', 'cherries', 'cherry', 'blackberries'], mango: ['mango'], banana: ['bananas', 'banana'],
  lemonjuice: ['lemon juice', 'juice of lemon', 'lime juice'], lemonzest: ['lemon zest', 'zest of lemon', 'lemon'], orangezest: ['orange zest', 'orange'], pb: ['peanut butter', 'almond butter', 'nut butter', 'pb'],
  darkchoc: ['chocolate chips', 'choc chips', 'dark chocolate', 'chocolate chip', 'chocolate'], oreo: ['oreos', 'oreo'], biscoff: ['biscoff', 'speculoos'], digestive: ['digestives', 'digestive', 'graham cracker', 'graham'],
};
const NAMES = Object.entries(ALIAS).flatMap(([id, a]) => a.map((n) => [n, id])).sort((a, b) => b[0].length - a[0].length);
// Swaps that change the numbers, so the reader is told.
const STANDIN = { 'oat milk': 1, 'coconut milk': 1, 'soy milk': 1, 'soya milk': 1, 'almond butter': 1, 'nut butter': 1, 'maple syrup': 1, 'agave syrup': 1, agave: 1, erythritol: 1, 'golden syrup': 1, syrup: 1, 'chocolate protein': 1, 'lime juice': 1, cherries: 1, cherry: 1, blackberries: 1, sweetener: 1, 'guar gum': 1, speculoos: 0 };
const ONE = { banana: 100, strawberries: 12, raspberries: 4, blueberries: 1.6, berries: 3, mango: 200, lemonjuice: 40 }; // grams each
const TBSP = { cocoa: 6, pb: 16, whey: 8, casein: 8, oats: 6, matcha: 6, xanthan: 8.4, honey: 21, allulose: 12, sugar: 12.5, cinnamon: 7.8, yoghurt: 15 };
const CUP = { raspberries: 125, berries: 140, strawberries: 150, blueberries: 150, mango: 165, banana: 150, oats: 90, yoghurt: 245, darkchoc: 170 };
const FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
// The last food named is the real one ("vanilla whey" is whey), and the longest name wins a tie ("almond milk").
function match(s) {
  s = s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(); s = s.split(/ (?:or|with|for|such as) /)[0]; if (!/syrup/.test(s)) s = s.replace(/sugar[- ]free/g, ' ');
  let best = null, end = -1; for (const h of NAMES) for (const m of s.matchAll(new RegExp(`(?<![a-z])${h[0].replace(/[-%]/g, '\\$&')}(?![a-z])`, 'g'))) if (m.index + h[0].length > end) { end = m.index + h[0].length; best = h; }
  return best && best[1] === 'whey' && /choc/.test(s) ? ['chocolate protein', 'whey'] : best;
}
const UNIT = '(kg|grams?|g|ml|millilit(?:re|er)s?|lit(?:re|er)s?|l|tablespoons?|tbsps?|teaspoons?|tsps?|cups?|scoops?|ounces?|oz|pinch(?:es)?|biscuits?|cookies?)';

function amountOf(s) {
  s = s.replace(/(?<!\d)0,(\d)/g, '0.$1').replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2'); // 0,7 g and 1,000 ml
  s = s.replace(/(\d)\s*([½¼¾⅓⅔⅛])/g, (_, a, b) => +a + FRAC[b]).replace(/[½¼¾⅓⅔⅛]/g, (c) => FRAC[c]).replace(/(\d+)\s+(\d)\/(\d)/g, (_, a, b, c) => +a + b / c).replace(/(\d+)\/(\d+)/g, (_, a, b) => a / b);
  const m = s.match(new RegExp(`(\\d+(?:\\.\\d+)?)(?:\\s*(?:-|–|to)\\s*\\d+(?:\\.\\d+)?)?\\s*${UNIT}\\b`)); if (m) return [+m[1], m[2], s.replace(m[0], ' ')];
  if (/\bpinch/.test(s)) return [1, 'pinch', s.replace(/\b(?:a\s+)?pinch(?:es)?\b/, ' ')];
  const n = s.match(/(?:^|\s)(\d+(?:\.\d+)?)(?=\s|$)/); return n ? [+n[1], '', s.replace(n[0], ' ')] : [null, '', s];
}
function convert(id, n, u) {
  const unit = CAT[id][1], own = unit === 'g' || unit === 'ml'; if (n == null) return CAT[id][4]; u = u.toLowerCase();
  if (/^kg|^l$|^lit/.test(u)) n *= 1000; else if (/^o/.test(u)) n *= 28.35; else if (/^scoop/.test(u)) n *= 30; else if (/^cup/.test(u)) n *= CUP[id] || 240;
  else if (/^t(ea|sp)/.test(u)) { if (unit === 'tsp') return n; n *= (TBSP[id] || 15) / 3; } else if (/^t/.test(u)) n *= TBSP[id] || 15;
  else if (/^pinch/.test(u)) return unit === 'pinch' ? n : unit === 'tsp' ? n * 0.1 : n * 0.3; else if (/^(b|coo)/.test(u)) return n; else if (!u) return own ? n * (ONE[id] || 1) : n;
  if (unit === 'tsp') return +(n / 2.6).toFixed(2); if (unit === 'pinch') return Math.max(1, Math.round(n / 0.4)); if (!own) return id === 'oreo' ? n / 11 : id === 'biscoff' ? n / 6.25 : id === 'digestive' ? n / 14.8 : 1; return n;
}
export function parseRecipe(text) {
  const out = { name: '', base: [], mix_in: [] }, ignored = [], swaps = []; let to = 'base', first = true;
  for (let raw of text.split(/[\n;]|(?<!\d),|,(?!\d)|\s\+\s/)) {
    let line = raw.replace(/^[\s>*•·\-–#\d.]*?(?=[\d½¼¾⅓⅔⅛]|[A-Za-z])/, '').replace(/[*_]/g, '').trim(); if (!line) continue;
    const low = line.toLowerCase(), head = low.match(/^(mix[\s-]?ins?|add[\s-]?ins?|toppings?|after spinning)\b\s*:?\s*/), base = low.match(/^(base|ingredients?|for the base)\b\s*:?\s*/);
    if (head) { to = 'mix_in'; line = line.slice(head[0].length); } else if (base) { to = 'base'; line = line.slice(base[0].length); }
    if (/^(method|instructions?|directions?|steps?)\b/i.test(line)) break;
    if (!line) continue;
    const [n, u, rest] = amountOf(line.toLowerCase()), hit = match(rest);
    if (first && n == null && to === 'base' && !base) { first = false; out.name = line.replace(/:$/, '').slice(0, 60); continue; } first = false;
    if (hit && (n != null || line.split(/\s+/).length <= 4)) { const amt = +convert(hit[1], n, u).toFixed(2), list = /mix[\s-]?in/i.test(line) && !head ? out.mix_in : out[to], old = list.find((i) => i.id === hit[1]); if (old) old.amount += amt; else list.push(make(hit[1], amt)); if (STANDIN[hit[0]]) swaps.push(`${hit[0]} counted as ${CAT[hit[1]][0].toLowerCase()}`); }
    else if (n != null && u && !hit) { const nm = rest.replace(/^\s*of\s+/, '').replace(/\s+/g, ' ').trim(); if (nm) out[to].push({ id: 'x-' + nm.replace(/[^a-z]+/g, '-'), name: nm[0].toUpperCase() + nm.slice(1), amount: +(/^(kg|l$|lit)/.test(u) ? n * 1000 : /^o/.test(u) ? n * 28.35 : /^t(ea|sp)/.test(u) ? n * 5 : /^t/.test(u) ? n * 15 : /^cup/.test(u) ? n * 240 : /^scoop/.test(u) ? n * 30 : n).toFixed(1), unit: 'g', optional: false }); }
    else ignored.push(line.slice(0, 60));
  }
  return { ...out, ignored, swaps };
}
export function asRecipe(d, number) {
  const t = totals([...d.base, ...d.mix_in]); return { number, name: d.name || 'My pint', kcal: t.kcal, protein_g: t.protein, carbs_g: null, fat_g: null, base: d.base, mix_in: d.mix_in, notes: null, custom: true, unknown: t.unknown };
}
