// What this phone remembers about its owner. Stays in localStorage, never leaves except name + drawing.
const KEY = 'kk_me';
const TITLES = [[0, 'Rust Rookie'], [600, 'Bolt Collector'], [1800, 'Skip Diver'], [4000, 'Crane Driver'], [8000, 'Yard Boss'], [16000, 'Baron of Bolts'], [32000, 'Scrap Royalty']];
export function load() { try { return { name: '', face: [], scrap: 0, nights: 0, wins: 0, ...JSON.parse(localStorage[KEY] || '{}') }; } catch { return { name: '', face: [], scrap: 0, nights: 0, wins: 0 }; } }
export function save(p) { const m = { ...load(), ...p }; try { localStorage[KEY] = JSON.stringify(m); } catch {} return m; }
export function level(scrap) { let i = TITLES.length - 1; while (i > 0 && scrap < TITLES[i][0]) i--; const n = TITLES[i + 1]; return { title: TITLES[i][1], next: n?.[1], need: n ? n[0] - scrap : 0, k: n ? (scrap - TITLES[i][0]) / (n[0] - TITLES[i][0]) : 1 }; }
