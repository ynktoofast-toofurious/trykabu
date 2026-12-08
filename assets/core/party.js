// The next concept: a menu guests can peek at, picks they can share with the host, and chipping in early.
// Pure functions, no I/O.
import { percentOf, sum } from './money.js';
import { HOST_ID, seated,                                } from './share.js';
import { formatWhen, parseMenuText } from './text.js';

import { arr, bool, enumOf, int, obj, str,             } from './validate.js';
import { TONES,           } from './voice.js';









/** none: hasn't said. later: settling up that day. sent: says they paid the host. confirmed: the host saw it arrive. */










/** What lights up when a guest taps a dish. Drawn in src/web/next/marks.js. */
export const MARKS = ['heart', 'bolt', 'star', 'sparkle', 'flame', 'leaf', 'cherry', 'glass', 'cake', 'sun', 'diamond', 'cap', 'lemon', 'flower', 'crown', 'plate']         ;


const THEME_MARKS                       = {
  'supper-club': 'heart', 'main-character': 'bolt', 'disco-nap': 'sparkle', matcha: 'leaf', 'cherry-coded': 'cherry', 'spritz-hour': 'glass', 'y2k-chrome': 'star', 'birthday-cake': 'cake', 'after-hours': 'bolt',
  'brunch-club': 'sun', 'bach-energy': 'diamond', 'honor-roll': 'cap', coastal: 'lemon', 'gothic-dinner': 'flame', 'picnic-check': 'flower', 'kin-la-belle': 'crown', 'clean-plate': 'plate',
};

/** How the host dresses the menu. */






export const plainLook = ()           => ({ mark: 'auto', logo: '', title: '' });
export const markFor = (themeId        , look          )       => (look.mark === 'auto' ? THEME_MARKS[themeId] ?? 'heart' : look.mark);





















/** A promise to pay part of the host's meal. */


/** A word to the whole table. */


export const MAX_NOTE = 60;
export const MAX_DISHES = 120;
/** From this many seats, the invite explains why chipping in early helps. */
export const BIG_TABLE = 8;

const dishId = str({ pattern: /^d-[a-z0-9]{4,20}$/ });
const picks = arr(dishId, { max: MAX_DISHES });
const logo = str({ max: 200_000, pattern: /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/ });
const lookSchema                   = {
  parse(input) {
    const x = (input ?? {})                           ;
    const [m, l, t] = [enumOf      (MARKS).parse(x.mark), logo.parse(x.logo), str({ max: 60 }).parse(x.title)];
    return { ok: true, value: { mark: m.ok ? m.value : 'auto', logo: l.ok ? l.value : '', title: t.ok ? t.value : '' } };
  },
};
const names = arr(str({ min: 1, max: 40 }), { max: 60 });
const notes = arr(obj({ guestId: str({ pattern: /^(host|g-[a-z0-9]{4,20})$/ }), text: str({ min: 1, max: MAX_NOTE }), at: int({ min: 0 }) }), { max: 60 });
const person = str({ pattern: /^(host|[gm]-[a-z0-9]{4,20})$/ });
const plates = arr(obj({ guestId: person, dishId, plate: int({ min: 2, max: 60 }) }), { max: 600 });
const flips = arr(person, { max: 60 });
const treats = arr(obj({ guestId: str({ pattern: /^g-[a-z0-9]{4,20}$/ }), cents: int({ min: 1, max: 9_999_999 }), at: int({ min: 0 }) }), { max: 60 });
/** For parties saved before a field existed. */
const orElse =    (inner           , fresh         )            => ({ parse: (input, path) => (input === undefined ? { ok: true, value: fresh() } : inner.parse(input, path)) });
const partySchema                = obj({
  id: str({ pattern: /^[a-z0-9]{6,20}$/ }),
  menu: arr(obj({ id: dishId, name: str({ min: 1, max: 80 }), cents: int({ min: 0, max: 999_999 }), kind: enumOf                    (['plate', 'shared']), section: str({ max: 40 }) }), { max: MAX_DISHES }),
  look: lookSchema,
  invited: orElse(names, () => []),
  hostPicks: picks,
  chipIn: bool(),
  extras: arr(obj({
    guestId: str({ pattern: /^[gm]-[a-z0-9]{4,20}$/ }), picks, shared: bool(), chip: enumOf           (['none', 'later', 'sent', 'confirmed']), chipCents: int({ min: 0, max: 9_999_999 }),
  }), { max: 60 }),
  notes: orElse(notes, () => []),
  plates: orElse(plates, () => []),
  mystery: orElse(bool(), () => false),
  flips: orElse(flips, () => []),
  ready: orElse(bool(), () => true),
  treatable: orElse(bool(), () => true),
  treats: orElse(treats, () => []),
  revealed: orElse(bool(), () => false),
  tone: orElse      (enumOf      (TONES), () => 'playful'),
});

export function readParty(input         )               {
  const r = partySchema.parse(input);
  return r.ok ? r.value : null;
}

export const newParty = (id        , menu        , chipIn         , look = plainLook(), tone       = 'playful')        => ({
  id, menu, look, invited: [], hostPicks: [], chipIn, extras: [], notes: [], plates: [], mystery: false, flips: [], ready: false, treatable: true, treats: [], revealed: false, tone,
});

/** One guest's picks and plans, made on first use. */
export function extrasFor(p       , guestId        )              {
  let e = p.extras.find((x) => x.guestId === guestId);
  if (!e) {
    e = { guestId, picks: [], shared: false, chip: 'none', chipCents: 0 };
    p.extras.push(e);
  }
  return e;
}

/** Forget a guest the host removed. */
export function dropGuest(p       , guestId        )       {
  p.extras = p.extras.filter((x) => x.guestId !== guestId);
  p.notes = p.notes.filter((x) => x.guestId !== guestId);
  p.plates = p.plates.filter((x) => x.guestId !== guestId);
  p.treats = p.treats.filter((x) => x.guestId !== guestId);
  p.flips = p.flips.filter((x) => x !== guestId);
}

// ---------- mystery guests ----------

export const MYSTERY = 'Mystery guest';

/** Hidden from the other guests? The host sees everyone, and everyone sees the host. */
export const masked = (p       , id        )          => id !== HOST_ID && p.mystery !== p.flips.includes(id);

export function setMystery(p       , on         )       {
  p.mystery = on;
  p.flips = [];
}

/** Hide or reveal one guest. */
export function flipMask(p       , id        )       {
  p.flips = p.flips.includes(id) ? p.flips.filter((x) => x !== id) : [...p.flips, id];
}



/** Who's at the table, the way one person sees it. */
export const faces = (t           , p       , viewerId        )         => seated(t).map((x) => {
  const hidden = viewerId !== HOST_ID && viewerId !== x.id && masked(p, x.id);
  return { id: x.id, name: hidden ? MYSTERY : x.name, hidden };
});

// ---------- names: one seat per person ----------

const sameName = (a        , b        )          => a.trim().toLowerCase() === b.trim().toLowerCase();

/** guestId is null for a seat the host saved that nobody has claimed. */


/** People already on the list whose name starts like this. */
export function nameHits(t           , p       , typed        )            {
  const q = typed.trim().toLowerCase();
  if (!q) return [];
  // Typing a letter must not give away a name the host is keeping secret: those need the whole name.
  const open = (name        ) => !p.mystery || name.toLowerCase() === q;
  const all            = [...p.invited.filter(open).map((name) => ({ name, guestId: null })), ...t.guests.filter((g) => !masked(p, g.id)).map((g) => ({ name: g.name, guestId: g.id.startsWith('g-') ? g.id : null }))];
  return all.filter((x) => x.name.toLowerCase().startsWith(q) || x.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q))).slice(0, 5);
}

/** Someone else who already answered under this exact name. */
export function nameClash(t           , typed        , myId               )                 {
  if (sameName(t.plan.hostName, typed)) return { name: t.plan.hostName, guestId: HOST_ID };
  const g = t.guests.find((x) => x.id.startsWith('g-') && x.id !== myId && sameName(x.name, typed));
  return g ? { name: g.name, guestId: g.id } : null;
}

/** The host expects someone. False when that name is already there. */
export function saveSeat(t           , p       , name        )          {
  const clean = name.trim().slice(0, 40);
  if (!clean || p.invited.length >= 60 || [t.plan.hostName, ...p.invited, ...t.guests.map((g) => g.name)].some((x) => sameName(x, clean))) return false;
  p.invited.push(clean);
  return true;
}

export function claimSeat(p       , name        )       {
  p.invited = p.invited.filter((x) => !sameName(x, name));
}

// ---------- the menu ----------

/** Menu text to dishes. A short line without a price ("Starters") names the section below it. */
export function parseMenu(text        )                          {
  const out                          = [];
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim();
    const [dish] = parseMenuText(row);
    if (dish) out.push({ name: dish.name, cents: dish.priceCents, kind: dish.kind === 'shared' || /\bshar(e|ing)\b|for the table/i.test(section) ? 'shared' : 'plate', section });
    else if (row && row.length <= 30 && !/[\d.!?]/.test(row)) section = row.replace(/[:\-–—\s]+$/, '');
    if (out.length >= MAX_DISHES) break;
  }
  return out;
}

export function menuSections(menu                 )                                          {
  const map = new Map                ();
  for (const d of menu) map.set(d.section, [...(map.get(d.section) ?? []), d]);
  return [...map].map(([name, dishes]) => ({ name, dishes }));
}

// ---------- sharing plates ----------

/** From this many people on one plate, the next one is offered a plate of their own. */
export const FORKS = 4;

const picksOf = (p       , id        )           => (id === HOST_ID ? p.hostPicks : p.extras.find((x) => x.guestId === id)?.picks ?? []);
const plateOf = (p       , id        , dish        )         => p.plates.find((x) => x.guestId === id && x.dishId === dish)?.plate ?? 1;

/** Plates of a shared dish and who's on each, not counting `exceptId`. Picks someone kept to themselves don't count. */
export function platesOf(t           , p       , dish        , exceptId = '')                                          {
  const map = new Map                  ();
  for (const { id } of seated(t)) {
    if (id === exceptId || !picksOf(p, id).includes(dish) || (id !== HOST_ID && !p.extras.find((x) => x.guestId === id)?.shared)) continue;
    const n = plateOf(p, id, dish);
    map.set(n, [...(map.get(n) ?? []), id]);
  }
  return [...map].map(([plate, who]) => ({ plate, who })).sort((a, b) => a.plate - b.plate);
}

/** A plate nobody's on yet. */
export const freshPlate = (t           , p       , dish        , id        )         => Math.min(60, Math.max(0, ...platesOf(t, p, dish, id).map((x) => x.plate)) + 1);
export const myPlate = (p       , id        , dish        )         => plateOf(p, id, dish);

export function setPlate(p       , id        , dish        , plate        )       {
  p.plates = p.plates.filter((x) => x.guestId !== id || x.dishId !== dish);
  if (plate > 1) p.plates.push({ guestId: id, dishId: dish, plate });
}

/** Tap a dish on or off. Something shared joins the first plate with room, or starts one. */
export function pickDish(t           , p       , id        , dish        )       {
  const had = picksOf(p, id);
  const next = had.includes(dish) ? had.filter((d) => d !== dish) : [...had, dish];
  if (id === HOST_ID) p.hostPicks = next;
  else extrasFor(p, id).picks = next;
  const shared = next.includes(dish) && p.menu.find((d) => d.id === dish)?.kind === 'shared';
  setPlate(p, id, dish, shared ? platesOf(t, p, dish, id).find((x) => x.who.length < FORKS)?.plate ?? freshPlate(t, p, dish, id) : 1);
}

/** How many people are on this person's plate so far, themselves included. */
export const forksOn = (t           , p       , id        , dish        )         => (platesOf(t, p, dish, id).find((x) => x.plate === plateOf(p, id, dish))?.who.length ?? 0) + 1;



/**
 * A friendly guess: their plates, their part of anything shared, then tax and tip. A shared plate is split by who's on it so
 * far, exactly like the bill will be. So being first never looks cheaper than it is, and it only drops as others join.
 */
export function estimate(t           , p       , id        )           {
  const mine = picksOf(p, id);
  const foodCents = sum(p.menu.filter((d) => mine.includes(d.id)).map((d) => (d.kind === 'shared' ? Math.ceil(d.cents / forksOn(t, p, id, d.id)) : d.cents)));
  const taxCents = percentOf(foodCents, t.taxRate);
  const tipCents = percentOf(foodCents, t.tipRate);
  return { foodCents, taxCents, tipCents, totalCents: foodCents + taxCents + tipCents };
}

// ---------- helping the host ----------



/** Picks people chose to share, plus the host's own. Private picks never show up here. */
export function orderLines(t           , p       )              {
  const names = new Map(seated(t).map((x) => [x.id, x.name]));
  return p.menu.flatMap((dish) => {
    const all = platesOf(t, p, dish.id);
    const ids = seated(t).map((x) => x.id).filter((id) => all.some((x) => x.who.includes(id)));
    const plates = dish.kind === 'shared' ? all.map((x) => x.who) : ids.map((id) => [id]);
    return ids.length ? [{ dish, qty: plates.length, who: ids.map((id) => ({ id, name: names.get(id) ?? '' })), plates }] : [];
  });
}

/** What the host sends the restaurant: a headcount and dishes. No guest names. */
export function orderMessage(t           , p       )         {
  const lines = orderLines(t, p).map((l) => `${l.qty} x ${l.dish.name}${l.dish.kind === 'shared' ? ' (to share)' : ''}`);
  return [
    `${t.plan.title}, hosted by ${t.plan.hostName}`, `${formatWhen(t.plan.startsAtLocal)} at ${t.plan.venueName}`, `${seated(t).length} confirmed so far, table for ${t.plan.capacity}`, '',
    'Our pre-order so far:', ...(lines.length ? lines : ['Nothing yet']), '', "We'll confirm the final order with you.",
  ].join('\n');
}

/** Start the bill from the picks, so the host only fixes what changed at the table. Each shared plate is its own line. */
export function billFromPicks(t           , p       , newId              )              {
  return orderLines(t, p).flatMap((l) => (l.dish.kind === 'shared'
    ? l.plates.map((who, i) => ({ id: newId(), name: l.plates.length > 1 ? `${l.dish.name.slice(0, 68)} (plate ${i + 1})` : l.dish.name, cents: l.dish.cents, who }))
    : [{ id: newId(), name: l.dish.name, cents: l.dish.cents * l.qty, who: l.who.map((w) => w.id) }]));
}

// ---------- treating the host ----------

/** About what the host's own order comes to. 0 when there's nothing to treat them to. */
export const hostTab = (t           , p       )        => (t.plan.billing === 'split' && p.treatable ? estimate(t, p, HOST_ID).totalCents : 0);
const coming = (t           , id        )          => t.guests.some((g) => g.id === id && g.rsvp === 'yes');
export const treatOf = (p       , id        )        => p.treats.find((x) => x.guestId === id)?.cents ?? 0;
/** What nobody else has promised yet. */
export const treatLeft = (t           , p       , id        )        => Math.max(0, hostTab(t, p) - sum(p.treats.filter((x) => x.guestId !== id && coming(t, x.guestId)).map((x) => x.cents)));

/** Promise some of the host's meal, or 0 to take it back. First come, first served: returns what they really got. */
export function treat(t           , p       , id        , cents       , now        )        {
  if (p.revealed || !coming(t, id)) return treatOf(p, id);
  const give = Math.max(0, Math.min(Math.floor(cents), treatLeft(t, p, id)));
  const mine = p.treats.find((x) => x.guestId === id);
  if (!give) p.treats = p.treats.filter((x) => x !== mine);
  else if (mine) mine.cents = give;
  else p.treats.push({ guestId: id, cents: give, at: now });
  return give;
}

/** The day is here: tell the host, and put the promises on the bill. Returns who to thank, once. */
export function revealTreats(t           , p       , today        )                                        {
  if (p.revealed || !p.treatable || t.plan.billing !== 'split' || today < t.plan.startsAtLocal.slice(0, 10)) return [];
  const real = p.treats.filter((x) => coming(t, x.guestId));
  if (!real.length) return [];
  p.revealed = true;
  t.treats = real.map(({ guestId, cents }) => ({ guestId, cents }));
  return real.map((x) => ({ name: t.guests.find((g) => g.id === x.guestId)?.name ?? '', cents: x.cents }));
}

// ---------- chipping in ----------

export const isBigTable = (t           )          => t.plan.capacity >= BIG_TABLE;

/** The host saw it arrive (or takes that back). What arrived comes off the guest's final share. */
export function confirmChip(t           , p       , guestId        , arrived         )       {
  const e = p.extras.find((x) => x.guestId === guestId);
  const g = t.guests.find((x) => x.id === guestId);
  if (!e || !g || (e.chip !== 'sent' && e.chip !== 'confirmed')) return;
  e.chip = arrived ? 'confirmed' : 'sent';
  g.early = arrived ? e.chipCents : 0;
}

// ---------- words to the table ----------

/** Say something. It replaces what this person said before; nothing takes it back. Saying the same thing again changes nothing. */
export function say(p       , guestId        , text        , now        )       {
  // One line, and no invisible characters that could flip the text around it.
  const clean = text.replace(/[\p{Cc}\s]+/gu, ' ').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, MAX_NOTE).replace(/[\uD800-\uDBFF]$/, '').trim();
  if (p.notes.find((n) => n.guestId === guestId)?.text === clean) return;
  p.notes = p.notes.filter((n) => n.guestId !== guestId);
  if (clean && p.notes.length < 60) p.notes.push({ guestId, text: clean, at: now });
}

/** size: 0 is the biggest. */


const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** What people at the table said, newest first. The newest is biggest; anything said around the same time is the same size. */
export function tableNotes(t           , p       , viewerId         = HOST_ID)              {
  const names = new Map(faces(t, p, viewerId).map((x) => [x.id, x.name]));
  const list = p.notes.flatMap((n) => { const name = names.get(n.guestId); return name ? [{ ...n, name }] : []; }).sort((a, b) => b.at - a.at);
  return list.map((n) => {
    const gap = list[0].at - n.at;
    return { ...n, size: gap <= 15 * MINUTE ? 0 : gap <= DAY / 4 ? 1 : gap <= 2 * DAY ? 2 : 3 };
  });
}

export function ago(at        , now        )         {
  const minutes = Math.floor((now - at) / MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  const days = Math.floor(minutes / (24 * 60));
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

// ---------- all set ----------



/** What really got saved for a guest who's coming. Null when their seat isn't there, so nobody is told "saved" for nothing. */
export function wrapUp(t           , p       , guestId        )                {
  if (!t.guests.some((g) => g.id === guestId && g.rsvp === 'yes')) return null;
  const e = p.extras.find((x) => x.guestId === guestId);
  const picks = e?.picks.length ?? 0;
  return { picks, shared: picks > 0 && e?.shared === true, chip: e?.chip ?? 'none', chipCents: e?.chipCents ?? 0, treatCents: treatOf(p, guestId) };
}

/** Nights until a party. 0 is today, negative is over. `today` looks like 2026-12-07. */
export const sleepsUntil = (startsAtLocal        , today        )         => Math.round((Date.parse(`${startsAtLocal.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

// ---------- signing in ----------

/** A US cell number as ten digits, or null. */
export function cleanPhone(input        )                {
  const d = input.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? d : null;
}

export function cleanEmail(input        )                {
  const v = input.trim().toLowerCase();
  return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(v) ? v : null;
}

/** Enough to recognise, not enough to use. */
export const maskPhone = (digits        )         => `the number ending in ${digits.slice(-2)}`;
export const maskEmail = (email        )         => email.replace(/^(.)[^@]*/, '$1•••');
