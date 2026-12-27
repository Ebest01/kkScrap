import crush from './crush.js';
import bomb from './bomb.js';
import dibs from './dibs.js';
import slap from './slap.js';
import eyeball from './eyeball.js';
import deadbeat from './deadbeat.js';
import rust from './rust.js';
import forgery from './forgery.js';
import safe from './safe.js';
export const GAMES = { crush, bomb, dibs, slap, eyeball, deadbeat, rust, forgery, safe };
export const FREE = Object.keys(GAMES).filter((k) => GAMES[k].free);
export const PASS = Object.keys(GAMES).filter((k) => !GAMES[k].free);
/** One Pass game is on loan to everybody each day. */
export const loaner = (ms = Date.now()) => PASS[Math.floor(ms / 86400000) % PASS.length];
