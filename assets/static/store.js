// GitHub Pages edition: what this browser remembers. Tables the host planned, and answers a guest gave.
import { readTable } from '../core/share.js';

const TABLE = 'kabu.table.';
const ANSWER = 'kabu.answer.';

const get = (key) => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const set = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const loadTable = (id) => readTable(get(TABLE + id));

export function saveTable(t) {
  return set(TABLE + t.plan.id, t);
}

/** Ask the browser not to clear tables when space runs low. It may say no; the private host link is the real backup. */
export function askToKeep() {
  navigator.storage?.persist?.().catch(() => {});
}

export function dropTable(id) {
  try { localStorage.removeItem(TABLE + id); } catch { /* nothing to remove */ }
}

export function allTables() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const t = key?.startsWith(TABLE) ? loadTable(key.slice(TABLE.length)) : null;
      if (t) out.push(t);
    }
  } catch { /* storage is blocked */ }
  return out.sort((a, b) => (a.plan.startsAtLocal < b.plan.startsAtLocal ? 1 : -1));
}

export function loadAnswer(planId) {
  const a = get(ANSWER + planId);
  return a && typeof a.guestId === 'string' && typeof a.name === 'string' ? { guestId: a.guestId, name: a.name, rsvp: a.rsvp === 'no' ? 'no' : 'yes' } : null;
}

export const saveAnswer = (planId, answer) => set(ANSWER + planId, answer);
