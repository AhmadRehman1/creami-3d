// Everything you save stays in this browser, on this device.
const KEY = 'creami3d', DEF = { pantry: ['milk', 'whey', 'syrup', 'pb', 'yoghurt', 'xanthan', 'berries', 'raspberries', 'salt'], custom: [], freezer: [], log: [], week: null, target: null };
let s; try { s = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { s = { ...DEF }; }
export const store = s;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
