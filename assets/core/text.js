// Small pure helpers: dates, menu-text parsing and payment deep links.
import { centsToDecimal, parseMoney } from './money.js';


const LOCAL_DT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isLocalDateTime(s        )          {
  const m = LOCAL_DT.exec(s);
  if (!m) return false;
  const [, y, mo, d, h, mi] = m.map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && h < 24 && mi < 60;
}

/** "2026-03-14T20:00" (wall time in the event's zone) -> "Sat, Mar 14 · 8:00 PM". No timezone math needed. */
export function formatWhen(startsAtLocal        )         {
  const m = LOCAL_DT.exec(startsAtLocal);
  if (!m) return startsAtLocal;
  const [, y, mo, d, h, mi] = m.map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(dt);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(dt);
  return `${day} · ${time}`;
}

export function isValidTimezone(tz        )          {
  if (!/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Offline fallback for menu import: "Cacio e pepe ...... $24" per line.
 * Used when no AI provider is wired, and as a cheap first pass for pasted text.
 */
export function parseMenuText(text        , max = 80)                  {
  const out                  = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const m = /^(.{2,80}?)[\s.·\-–—:|]*\$?\s?(\d{1,4}(?:\.\d{1,2})?)\s*$/.exec(line);
    if (!m) continue;
    const name = m[1].replace(/[\s.·\-–—:|$]+$/, '').trim();
    const price = parseMoney(m[2]);
    if (!name || price === null || price === 0) continue;
    const shared = /\b(for the table|to share|sharing|platter|family style)\b/i.test(name);
    out.push({ name, priceCents: price, kind: shared ? 'shared' : 'plate', note: '' });
    if (out.length >= max) break;
  }
  return out;
}



export const HANDLE_PATTERNS = {
  venmo: /^[A-Za-z0-9_-]{2,30}$/,
  cashApp: /^[A-Za-z][A-Za-z0-9_]{0,19}$/,
  paypal: /^[A-Za-z0-9]{2,30}$/,
  zelle: /^([^\s@]{1,64}@[^\s@]{1,255}\.[A-Za-z]{2,}|\+?[0-9 ()-]{7,20})$/,
}         ;

export function cleanHandle(kind                  , value        )                {
  let v = String(value ?? '').trim();
  if (kind === 'venmo') v = v.replace(/^@/, '');
  if (kind === 'cashApp') v = v.replace(/^\$/, '');
  if (!v) return null;
  return HANDLE_PATTERNS[kind].test(v) ? v : null;
}

/**
 * Pre-filled payment links. Kabu never moves or holds money: these open the guest's own app.
 * Link formats MUST be re-verified on real iOS/Android devices before launch (docs/VS_CODE_HANDOFF.md).
 */
export function payLinks(handles            , amountCents       , note        )            {
  const amount = centsToDecimal(amountCents);
  // Chat apps can end a link at an apostrophe or bracket, so those are escaped too.
  const n = encodeURIComponent(note.slice(0, 60)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const links            = [];
  if (handles.venmo) links.push({ label: 'Venmo', href: `https://venmo.com/${encodeURIComponent(handles.venmo)}?txn=pay&amount=${amount}&note=${n}` });
  if (handles.cashApp) links.push({ label: 'Cash App', href: `https://cash.app/$${encodeURIComponent(handles.cashApp)}/${amount}` });
  if (handles.paypal) links.push({ label: 'PayPal', href: `https://paypal.me/${encodeURIComponent(handles.paypal)}/${amount}USD` });
  return links;
}
