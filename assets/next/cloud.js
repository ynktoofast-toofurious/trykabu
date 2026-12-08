// Concept preview: a pretend online service. Everything stays in this browser, so a host tab and a guest tab share it
// and see each other's changes. Signing in is a mock-up: no text or email is sent, and the number is never saved.
// At launch, a real service replaces this file; the screens don't change.
import { newParty, readParty } from '../core/party.js';
import { encodeInvite } from '../core/share.js';
import { inviteUrl, root } from '../static/dom.js';
import { allTables, loadTable, saveTable } from '../static/store.js';

const PARTY = 'kabu.next.party.';
const ME = 'kabu.next.me.';
const SESSION = 'kabu.next.session';
const PROFILE = 'kabu.next.profile';

export const hostUrl = (id = '') => `${new URL('host/', root).href}${id ? `#${id}` : ''}`;
export const signinUrl = (id = '') => `${new URL('signin/', root).href}${id ? `#${id}` : ''}`;
export const guestUrl = (id) => `${new URL('invite/', root).href}#${id}`;
/** The invite to send. It carries the plan, so it opens on any phone; there, guests answer with a link they send back. */
export const sendUrl = (plan) => inviteUrl(encodeInvite(plan));
export const billUrl = (id) => `${new URL('table/', root).href}#t${id}`;
export const meUrl = () => new URL('me/', root).href;
/** The planner, started from a spot or an idea. */
export const planFrom = (what) => `${new URL('new/', root).href}#${what}`;
export const planUrl = (again = '') => `${new URL('new/', root).href}${again ? `#again-${again}` : ''}`;

const get = (key) => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const set = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/** A table and its extras, or null. */
export function load(id) {
  const table = loadTable(id);
  return table ? { table, party: readParty(get(PARTY + id)) ?? newParty(id, [], table.plan.billing === 'split') } : null;
}

export function save({ table, party }) {
  set(PARTY + party.id, party);
  return saveTable(table);
}

/** Change the latest copy. */
export function update(id, fn) {
  const now = load(id);
  if (!now) return;
  fn(now.table, now.party);
  save(now);
}

export const all = () => allTables().map((t) => load(t.plan.id));

// --- who am I ---
export const session = () => get(SESSION);
export const signIn = (label) => set(SESSION, { label });
export const signOut = () => localStorage.removeItem(SESSION);

/** The guest using this browser, for one party. */
export const me = (id) => get(ME + id);
export const saveMe = (id, value) => set(ME + id, value);

/** A guest's profile. In this preview one browser plays both parts, so it's kept apart from the host's sign-in. At launch they're one. */
export const profile = () => get(PROFILE);
export const saveProfile = (value) => set(PROFILE, value); // { name, label }
export function signOutGuest() {
  for (const key of Object.keys(localStorage)) if (key === PROFILE || key.startsWith(ME)) localStorage.removeItem(key);
}

/** Parties this guest answered. */
export const myParties = () => Object.keys(localStorage).filter((key) => key.startsWith(ME)).flatMap((key) => {
  const it = load(key.slice(ME.length));
  const g = it?.table.guests.find((x) => x.id === get(key)?.guestId);
  return g ? [{ ...it, rsvp: g.rsvp }] : [];
});

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOver() {
  for (const key of Object.keys(localStorage)) if (/^kabu\.(next|table|answer)\b/.test(key)) localStorage.removeItem(key);
}
