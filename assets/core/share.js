// Tables without a server (the GitHub Pages edition). Pure functions, no I/O.
//
// - The host's table lives in their own browser (HostTable).
// - The invite is a link that carries the plan after the "#", which browsers never send to the web server.
// - A guest's answer is a link too: the guest texts it back, and tapping it adds them to the host's list.
// - A private host link carries the whole table, to move it to another device.
// Everything read from a link or from storage is untrusted: it passes a schema here first.
import { decideTax, parseBill, parseDetails, parseTheme } from './forms.js';
import { computeLedger,                              } from './ledger.js';
import { formatMoney } from './money.js';
import { occasionInfo, OCCASION_IDS } from './occasions.js';
import { isUsState, lookupTax } from './tax.js';
import { cleanHandle, formatWhen, isLocalDateTime, isValidTimezone, payLinks } from './text.js';
import { getTheme, isValidCustomTheme } from './themes.js';

import { arr, bool, enumOf, int, nullable, obj, str, withDefault,             } from './validate.js';

// ---------- shapes ----------

/** What every guest may see. This, and nothing else, goes into the invite link. */

























                                                    






/** One line of the bill. `who` shares it evenly; nobody means it is unclaimed. */






















export const HOST_ID = 'host';
export const MAX_GUESTS = 60;
export const MAX_ITEMS = 150;
const MAX_CENTS = 999_999_999;

// ---------- schemas ----------

/** One line of text: no control characters, no line breaks. */
const line = (min        , max        )                 => {
  const inner = str({ min, max });
  return { parse: (input, path) => inner.parse(typeof input === 'string' ? input.replace(/[\u0000-\u001F\u007F\u2028\u2029]+/g, ' ') : input, path) };
};
const where =    (inner           , test                   )            => ({
  parse(input, path = '') {
    const r = inner.parse(input, path);
    return r.ok && !test(r.value) ? { ok: false, errors: [`${path || 'value'}: is not valid`] } : r;
  },
});
const planId = str({ pattern: /^[a-z0-9]{6,20}$/ });
const personId = str({ pattern: /^[gm]-[a-z0-9]{4,20}$/ });

const customTheme                             = {
  parse: (input, path = '') => (input === null || input === undefined ? { ok: true, value: null }
    : isValidCustomTheme(input) ? { ok: true, value: { accent: input.accent, pop: input.pop, font: input.font, pattern: input.pattern } }
    : { ok: false, errors: [`${path}: is not valid`] }),
};

const planSchema               = obj({
  id: planId,
  title: line(1, 80),
  occasion: enumOf          (OCCASION_IDS),
  billing: enumOf         (['split', 'off']),
  hostName: line(1, 40),
  startsAtLocal: where(str({ max: 16 }), isLocalDateTime),
  timezone: where(str({ max: 60 }), isValidTimezone),
  venueName: line(1, 80),
  venueAddress: line(0, 160),
  venueCity: line(0, 60),
  venueState: where(str({ max: 2 }), (s) => s === 'XX' || isUsState(s)),
  capacity: int({ min: 2, max: 60 }),
  themeId: where(str({ max: 40 }), (id) => id === 'custom' || getTheme(id) !== undefined),
  customTheme,
});

const replySchema                = obj({ planId, guestId: where(personId, (id) => id.startsWith('g-')), name: line(1, 40), rsvp: enumOf              (['yes', 'no']) });

const cover                      = {
  parse(input) {
    const x = (input ?? {})                           ;
    if (x.mode === 'guest' && personId.parse(x.guestId).ok) return { ok: true, value: { mode: 'guest', guestId: x.guestId           } };
    if (x.mode === 'percent' && int({ min: 1, max: 100_000 }).parse(x.percentRate).ok) return { ok: true, value: { mode: 'percent', percentRate: x.percentRate           } };
    return { ok: true, value: { mode: 'none' } };
  },
};

const handles                     = {
  parse(input) {
    const src = (input ?? {})                           ;
    const out             = {};
    for (const k of ['venmo', 'cashApp', 'paypal', 'zelle']         ) {
      const v = typeof src[k] === 'string' ? cleanHandle(k, src[k]) : null;
      if (v) out[k] = v;
    }
    return { ok: true, value: out };
  },
};

const treats = arr(obj({ guestId: personId, cents: int({ min: 1, max: 9_999_999 }) }), { max: MAX_GUESTS });
const tableSchema                    = obj({
  plan: planSchema,
  taxRate: int({ min: 0, max: 30_000 }),
  tipRate: int({ min: 0, max: 50_000 }),
  taxSource: line(0, 120),
  guests: arr(obj({ id: personId, name: line(1, 40), rsvp: enumOf              (['yes', 'no']), paid: bool(), early: withDefault(int({ min: 0, max: 9_999_999 }), 0) }), { max: MAX_GUESTS }),
  items: arr(obj({ id: str({ pattern: /^[a-z0-9-]{4,24}$/ }), name: line(1, 80), cents: int({ min: 0, max: 9_999_999 }), who: arr(str({ pattern: /^(host|[gm]-[a-z0-9]{4,20})$/ }), { max: MAX_GUESTS + 1 }) }), { max: MAX_ITEMS }),
  taxCents: nullable(int({ min: 0, max: MAX_CENTS })),
  tipCents: nullable(int({ min: 0, max: MAX_CENTS })),
  cover,
  treats: { parse: (input, path) => (input === undefined ? { ok: true, value: [] } : treats.parse(input, path)) },
  unclaimed: enumOf                 (['split_evenly', 'host_covers']),
  handles,
});

export function readTable(input         )                   {
  const r = tableSchema.parse(input);
  return r.ok ? r.value : null;
}

// ---------- links ----------

// "i…k": the first letter says what the link is, the last one shows it arrived whole. Chat apps sometimes cut long
// links or drop a trailing "-" or "_", so a link that doesn't end in k is treated as broken instead of half-read.


function pack(kind          , value         )         {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `${kind}${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}k`;
}

function unpack(kind          , text        , max        )          {
  if (text.length > max || !new RegExp(`^${kind}[A-Za-z0-9_-]+k$`).test(text)) return null;
  try {
    const bin = atob(text.slice(1, -1).replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

// The invite is texted around, so it travels as a short list instead of named fields.
export function encodeInvite(p      )         {
  return pack('i', [p.id, p.title, p.occasion, p.billing, p.hostName, p.startsAtLocal, p.timezone, p.venueName, p.venueAddress, p.venueCity, p.venueState, p.capacity, p.themeId, ...(p.customTheme ? [p.customTheme] : [])]);
}

export function decodeInvite(text        )              {
  const a = unpack('i', text, 6000);
  if (!Array.isArray(a)) return null;
  const [id, title, occasion, billing, hostName, startsAtLocal, timezone, venueName, venueAddress, venueCity, venueState, capacity, themeId, theme] = a;
  const r = planSchema.parse({ id, title, occasion, billing, hostName, startsAtLocal, timezone, venueName, venueAddress, venueCity, venueState, capacity, themeId, customTheme: theme ?? null });
  return r.ok ? r.value : null;
}

export const encodeReply = (r       )         => pack('r', [r.planId, r.guestId, r.name, r.rsvp]);

export function decodeReply(text        )               {
  const a = unpack('r', text, 1000);
  if (!Array.isArray(a)) return null;
  const r = replySchema.parse({ planId: a[0], guestId: a[1], name: a[2], rsvp: a[3] });
  return r.ok ? r.value : null;
}

export const encodeTable = (t           )         => pack('h', t);
export const decodeTable = (text        )                   => readTable(unpack('h', text, 200_000));

// ---------- the host's table ----------

/** A new table from the planner's form. `ids` are made by the caller, so this stays pure. */
export function tableFromForm(f                 , id        , fallbackTz        )                                          {
  const d = parseDetails(f, true, fallbackTz);
  const theme = parseTheme(f);
  const bill = parseBill(f, true);
  const errors = [...d.errors, ...(theme ? [] : ['Pick a theme (or fix the custom colors).']), ...bill.errors];
  if (!d.value || !theme || !bill.value) return { errors };
  const v = d.value;
  const tax = decideTax(bill.value, lookupTax({ city: v.venueCity, state: v.venueState, zip: v.venueZip }));
  if ('error' in tax) return { errors: [tax.error] };
  return {
    errors,
    value: {
      plan: {
        id, title: v.title, occasion: v.occasion, billing: bill.value.billing, hostName: v.hostName, startsAtLocal: v.startsAtLocal, timezone: v.timezone,
        venueName: v.venueName, venueAddress: v.venueAddress, venueCity: v.venueCity, venueState: v.venueState, capacity: v.capacity, themeId: theme.themeId, customTheme: theme.customTheme,
      },
      taxRate: tax.taxRate, tipRate: bill.value.tipRate, taxSource: tax.taxSource,
      guests: [], items: [], taxCents: null, tipCents: null, cover: { mode: 'none' }, treats: [], unclaimed: 'split_evenly', handles: {},
    },
  };
}

/** Turn bill splitting on later: the venue's tax if we know it, else 0 until the host types the receipt's. */
export function startBill(t           )       {
  const est = lookupTax({ city: t.plan.venueCity, state: t.plan.venueState });
  const tax = decideTax({ billing: 'split', taxRate: null, tipRate: t.tipRate }, est);
  t.plan.billing = 'split';
  t.taxRate = 'error' in tax ? 0 : tax.taxRate;
  t.taxSource = 'error' in tax ? '' : tax.taxSource;
}

/** Add or update a guest from their answer. Returns false when the list is full. */
export function applyReply(t           , r       )          {
  let g = t.guests.find((x) => x.id === r.guestId);
  if (!g) {
    // The host may have added them by hand first: same name, no answer linked yet. Keep their plates.
    g = t.guests.find((x) => x.id.startsWith('m-') && x.name.toLowerCase() === r.name.toLowerCase());
    if (g) renameId(t, g.id, r.guestId);
  }
  if (g) {
    g.id = r.guestId;
    g.name = r.name;
    g.rsvp = r.rsvp;
    return true;
  }
  if (t.guests.length >= MAX_GUESTS) return false;
  t.guests.push({ id: r.guestId, name: r.name, rsvp: r.rsvp, paid: false, early: 0 });
  return true;
}

function renameId(t           , from        , to        )       {
  for (const item of t.items) item.who = item.who.map((id) => (id === from ? to : id));
  if (t.cover.mode === 'guest' && t.cover.guestId === from) t.cover = { mode: 'guest', guestId: to };
}

export function removeGuest(t           , id        )       {
  t.guests = t.guests.filter((g) => g.id !== id);
  for (const item of t.items) item.who = item.who.filter((w) => w !== id);
  if (t.cover.mode === 'guest' && t.cover.guestId === id) t.cover = { mode: 'none' };
  t.treats = t.treats.filter((x) => x.guestId !== id);
}

/** The host plus everyone who said yes. */
export function seated(t           )                                      {
  return [{ id: HOST_ID, name: t.plan.hostName }, ...t.guests.filter((g) => g.rsvp === 'yes').map((g) => ({ id: g.id, name: g.name }))];
}

/**
 * Guests who chose to pay some of the host's own meal: it moves from the host to them, first come, first served. Never more
 * than they promised, never more than the host's own part, and nobody else's share changes.
 */
function addTreats(t           , l        )         {
  let left = l.lines.find((x) => x.isHost)?.grossCents ?? 0;
  for (const x of t.treats) {
    const line = l.lines.find((y) => y.guestId === x.guestId && !y.isHost);
    const cents = line ? Math.min(x.cents, left) : 0;
    if (!line || !cents) continue;
    left -= cents;
    line.treatCents = (line.treatCents ?? 0) + cents;
    line.owesCents += cents;
    l.collectCents += cents;
    l.hostNetCents -= cents;
  }
  l.balanced = l.collectCents + l.hostNetCents === l.billTotalCents;
  return l;
}

/** The same split engine as the full app. Every bill line is an order shared by whoever had it. */
export function tableLedger(t           )         {
  const eventId = t.plan.id;
  const at = (i        ) => `2000-01-01T00:00:${String(i).padStart(2, '0')}.000Z`;
  return addTreats(t, computeLedger({
    guests: [
      { id: HOST_ID, eventId, name: t.plan.hostName, rsvp: 'yes', isHost: true, joinedAt: '1999-12-31T00:00:00.000Z' },
      ...t.guests.map((g, i) => ({ id: g.id, eventId, name: g.name, rsvp: g.rsvp, isHost: false, joinedAt: at(i) })),
    ],
    items: t.items.map((item, i) => ({ id: item.id, eventId, name: item.name, priceCents: item.cents, kind: 'shared'         , orderedQty: 1, note: '', sortIndex: i })),
    claims: t.items.flatMap((item) => [...new Set(item.who)].map((guestId) => ({ eventId, guestId, itemId: item.id, qty: 1 }))),
    taxRate: t.taxRate,
    tipRate: t.tipRate,
    actualTaxCents: t.taxCents,
    actualTipCents: t.tipCents,
    secretCover: t.cover,
    unclaimedPolicy: t.unclaimed,
  }));
}

// ---------- words ----------

export const whereLine = (p      )         => [p.venueName, p.venueAddress, [p.venueCity, p.venueState === 'XX' ? '' : p.venueState].filter(Boolean).join(', ')].filter(Boolean).join(', ');

export const inviteMessage = (p      , link        )         => `You're invited: ${p.title}\n${formatWhen(p.startsAtLocal)} at ${p.venueName}\nAre you in? ${link}`;

export const nudgeMessage = (p      , link        )         => `${p.title} is ${formatWhen(p.startsAtLocal)} at ${p.venueName}. Haven't answered yet? ${link}`;

export const replyMessage = (p      , r       , link        )         =>
  `${r.rsvp === 'yes' ? `I'm in for ${p.title}!` : `I can't make ${p.title}.`} ${r.name}\n${p.hostName}, tap to ${r.rsvp === 'yes' ? 'add me to your table' : 'update your table'}: ${link}`;

/** What a guest already sent the host, before the bill. */
export const earlyFor = (t           , guestId        )        => t.guests.find((g) => g.id === guestId)?.early ?? 0;

/** What the host sends one guest: the number, every line behind it, and ways to pay. Nothing about anyone else's share. */
export function shareMessage(t           , l            )         {
  const p = t.plan;
  const early = earlyFor(t, l.guestId);
  const left = l.owesCents - early;
  const back = left < 0 ? ` You chipped in ${formatMoney(early)}, so ${p.hostName} owes you ${formatMoney(-left)} back.` : '';
  if (l.owesCents === 0) {
    return `${l.coveredCents > 0 ? `${p.title}: tonight's on ${p.hostName}. You don't owe anything.` : `${p.title}: you don't owe anything.`}${back}`;
  }
  const treat = l.treatCents ?? 0;
  const share = `${p.title}: your share is ${formatMoney(l.owesCents - treat)}${treat ? `, plus ${formatMoney(treat)} to treat ${p.hostName}` : ''}`;
  const out = [!early ? `${share}${treat ? `. That's ${formatMoney(l.owesCents)}` : ''}.` : left > 0 ? `${share}, so ${formatMoney(left)} is left.` : left === 0 ? `${share}, and you're all settled.` : `${share}.${back}`, ''];
  for (const i of l.items) out.push(`${i.name}${i.splitWays > 1 ? ` (split ${i.splitWays} ways)` : ''}: ${formatMoney(i.cents)}`);
  if (l.unclaimedCents) out.push(`Your part of unclaimed items: ${formatMoney(l.unclaimedCents)}`);
  if (l.taxCents) out.push(`Tax: ${formatMoney(l.taxCents)}`);
  if (l.tipCents) out.push(`Tip: ${formatMoney(l.tipCents)}`);
  if (l.coveredCents) out.push(`Treat from ${p.hostName}: -${formatMoney(l.coveredCents)}`);
  if (treat) out.push(`Your treat for ${p.hostName}: ${formatMoney(treat)}`);
  if (early) out.push(`Already chipped in: -${formatMoney(early)}`);
  if (left <= 0) return out.join('\n');
  const ways = payLinks(t.handles, left, p.title).map((w) => `${w.label}: ${w.href}`);
  if (t.handles.zelle) ways.push(`Zelle: ${t.handles.zelle}`);
  if (ways.length) out.push('', `Pay ${p.hostName}:`, ...ways);
  return out.join('\n');
}

export const itemsWord = (p      )         => occasionInfo(p.occasion).itemsWord;

// ---------- calendar ----------

/** Wall time in an IANA zone -> UTC milliseconds. */
export function wallToUtc(local        , tz        )         {
  const guess = Date.parse(`${local}:00Z`);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const offset = (ts        ) => {
    const p = Object.fromEntries(fmt.formatToParts(ts).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts;
  };
  const first = guess - offset(guess);
  return guess - offset(first);
}

const icsTime = (ms        )         => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s        )         => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Calendar lines may hold 75 bytes; longer ones continue on the next line after a space. */
function icsFold(l        )         {
  const enc = new TextEncoder();
  const rows           = [];
  let row = '';
  for (const ch of l) {
    if (enc.encode(row + ch).length > 74) {
      rows.push(row);
      row = ' ';
    }
    row += ch;
  }
  return [...rows, row].join('\r\n');
}

/** An "Add to calendar" file. There is no end time on an invite, so it holds two hours. */
export function calendarFile(p      , now        )         {
  const start = wallToUtc(p.startsAtLocal, p.timezone);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Try Kabu//EN', 'BEGIN:VEVENT',
    `UID:${p.id}@trykabu.com`, `DTSTAMP:${icsTime(now)}`, `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(start + 2 * 3600_000)}`,
    `SUMMARY:${icsText(p.title)}`, `LOCATION:${icsText(whereLine(p))}`, `DESCRIPTION:${icsText(`Hosted by ${p.hostName}`)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(icsFold).join('\r\n');
}
