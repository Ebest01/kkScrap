// Junk from every decade. Pips change a bot's stats in the arena:
//   a = power, d = armour, s = speed, r = reload
export const SLOTS = ['weapon', 'armour', 'legs', 'engine', 'hat'];
export const PARTS = {
  rollingpin: { slot: 'weapon', name: 'Rolling Pin', era: '1950s', a: 3 },
  vinyl: { slot: 'weapon', name: 'Vinyl Record', era: '1970s', a: 2, s: 1 },
  brolly: { slot: 'weapon', name: 'Umbrella', era: '1960s', a: 2, d: 1 },
  plunger: { slot: 'weapon', name: 'Plunger', era: 'Timeless', a: 1, r: 2 },
  toaster: { slot: 'armour', name: 'Toaster', era: '1950s', d: 2, r: 1 },
  boombox: { slot: 'armour', name: 'Boombox', era: '1980s', d: 2, a: 1 },
  washer: { slot: 'armour', name: 'Washing Machine', era: '1990s', d: 4, s: -1 },
  telly: { slot: 'armour', name: 'Old Telly', era: '1970s', d: 3 },
  skates: { slot: 'legs', name: 'Roller Skate', era: '1980s', s: 3 },
  pogo: { slot: 'legs', name: 'Pogo Stick', era: '1960s', s: 2, r: 1 },
  mower: { slot: 'legs', name: 'Lawnmower', era: '1990s', s: 1, a: 2 },
  chair: { slot: 'legs', name: 'Office Chair', era: '2000s', s: 2, d: 1 },
  kettle: { slot: 'engine', name: 'Kettle', era: '1940s', r: 3 },
  lavalamp: { slot: 'engine', name: 'Lava Lamp', era: '1970s', r: 2, d: 1 },
  blender: { slot: 'engine', name: 'Blender', era: '2010s', r: 2, a: 1 },
  rocket: { slot: 'engine', name: 'Firework', era: 'Party', r: 1, s: 2 },
  cone: { slot: 'hat', name: 'Traffic Cone', era: 'Borrowed', d: 3 },
  gnome: { slot: 'hat', name: 'Garden Gnome', era: '1980s', perk: 'Saves you from one fall' },
  disco: { slot: 'hat', name: 'Disco Ball', era: '1970s', a: 2, r: 1 },
  duck: { slot: 'hat', name: 'Rubber Duck', era: 'Bathtime', perk: 'Rammers bounce off harder' },
};
export const ITEM_IDS = Object.keys(PARTS);
export const TIERS = ['', 'RUSTY', 'SHINY', 'GOLDEN'];
export const STAT_NAMES = { a: 'POWER', d: 'ARMOUR', s: 'SPEED', r: 'RELOAD' };

/** Pips for a part at a tier: each tier above rusty adds one pip to its best stat. */
export function pips(id, tier = 1) {
  const p = PARTS[id], o = {};
  for (const k of 'adsr') if (p[k]) o[k] = p[k];
  const main = Object.keys(o).sort((x, y) => o[y] - o[x])[0] || 'd';
  if (tier > 1) o[main] = (o[main] || 0) + tier - 1;
  return o;
}

/** parts: { slot: [id, tier] } -> multipliers used by the arena. */
export function stats(parts) {
  const t = { a: 0, d: 0, s: 0, r: 0 };
  let gnome = false, duck = false;
  for (const e of Object.values(parts)) {
    if (!e) continue;
    const o = pips(e[0], e[1]);
    for (const k in o) t[k] += o[k];
    if (e[0] === 'gnome') gnome = true;
    if (e[0] === 'duck') duck = true;
  }
  return { a: 1 + t.a * 0.08, d: 1 + t.d * 0.12, s: 1 + t.s * 0.035, r: 1 + t.r * 0.08, gnome, duck };
}

/** Pick cards: empty slots first, then upgrades. */
export function offer(parts, tier, count, r) {
  const empty = SLOTS.filter((s) => !parts[s]);
  const pool = empty.length ? empty : SLOTS;
  const slots = r.shuffle(pool);
  while (slots.length < count) slots.push(r.pick(pool));
  const seen = new Set(), out = [];
  for (const s of slots.slice(0, count)) {
    const ids = ITEM_IDS.filter((i) => PARTS[i].slot === s && !seen.has(i) && parts[s]?.[0] !== i);
    const id = r.pick(ids);
    seen.add(id);
    out.push([id, tier]);
  }
  return out;
}

export const plural = (id) => PARTS[id].name.replace(/x$/, 'xe').replace(/([^aeiou])y$/, '$1ie') + 's';
