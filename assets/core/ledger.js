// The split engine. Pure, deterministic, integer cents only.
//
// Invariants (enforced by tests in tests/ledger.test.ts):
//   1. Every cent of the bill is assigned: sum(non-host owes) + hostNet === billTotal.
//   2. Secret Cover never increases what any other guest owes.
//   3. Nothing is hidden from the guest who pays it: every component of `owesCents`
//      appears in that guest's own line (items, shared, unclaimed share, tax, tip, cover).
//   4. Same input -> same output (ties broken by join order, then id).
import { allocate, percentOf, splitEvenly, sum } from './money.js';
































































/** Guests who are eating: everyone who said yes, plus the host. Deterministic order. */
export function diners(guests                  )          {
  return guests
    .filter((g) => g.isHost || g.rsvp === 'yes')
    .slice()
    .sort((a, b) => (a.joinedAt === b.joinedAt ? (a.id < b.id ? -1 : 1) : a.joinedAt < b.joinedAt ? -1 : 1));
}

export function computeLedger(input             )         {
  const issues           = [];
  const people = diners(input.guests);
  const index = new Map(people.map((g, i) => [g.id, i]));
  const host = people.find((g) => g.isHost);
  if (!host) issues.push('No host found among diners.');

  const final = input.items.some((i) => i.orderedQty !== null);
  const lines               = people.map((g) => ({
    guestId: g.id,
    name: g.name,
    isHost: g.isHost,
    items: [],
    platesCents: 0,
    sharedCents: 0,
    unclaimedCents: 0,
    subtotalCents: 0,
    taxCents: 0,
    tipCents: 0,
    grossCents: 0,
    coveredCents: 0,
    owesCents: 0,
  }));
  const itemStats                           = {};
  let unclaimedPool = 0;

  for (const item of input.items) {
    const claims = input.claims
      .filter((c) => c.itemId === item.id && c.qty > 0 && index.has(c.guestId))
      .sort((a, b) => (index.get(a.guestId)          ) - (index.get(b.guestId)          ));
    const claimedQty = sum(claims.map((c) => c.qty));
    const stat           = { itemId: item.id, claimedQty, participants: claims.length, unclaimedQty: 0 };
    itemStats[item.id] = stat;

    if (item.kind === 'shared') {
      const ordered = item.orderedQty === null ? true : item.orderedQty > 0;
      if (!ordered) continue;
      if (claims.length > 0) {
        const parts = splitEvenly(item.priceCents, claims.length);
        claims.forEach((c, k) => {
          const line = lines[index.get(c.guestId)          ];
          line.sharedCents += parts[k];
          line.items.push({ itemId: item.id, name: item.name, kind: item.kind, qty: 1, cents: parts[k], splitWays: claims.length });
        });
      } else if (item.orderedQty !== null) {
        unclaimedPool += item.priceCents;
        stat.unclaimedQty = 1;
      }
      continue;
    }

    // plates and extras
    const ordered = item.orderedQty;
    if (ordered !== null && claimedQty > ordered) {
      issues.push(`${item.name}: ${claimedQty} claimed but the receipt shows ${ordered}. Cost shared by claimers.`);
      const parts = allocate(item.priceCents * ordered, claims.map((c) => c.qty));
      claims.forEach((c, k) => addPlate(lines[index.get(c.guestId)          ], item, c.qty, parts[k]));
      continue;
    }
    for (const c of claims) addPlate(lines[index.get(c.guestId)          ], item, c.qty, item.priceCents * c.qty);
    if (ordered !== null && ordered > claimedQty) {
      stat.unclaimedQty = ordered - claimedQty;
      unclaimedPool += item.priceCents * stat.unclaimedQty;
    }
  }

  // Unclaimed food: split across the table, or the host takes it.
  let hostPoolSubtotal = 0;
  if (unclaimedPool > 0) {
    if (input.unclaimedPolicy === 'split_evenly' && lines.length > 0) {
      splitEvenly(unclaimedPool, lines.length).forEach((part, i) => (lines[i].unclaimedCents += part));
    } else {
      hostPoolSubtotal = unclaimedPool;
    }
  }

  for (const line of lines) line.subtotalCents = line.platesCents + line.sharedCents + line.unclaimedCents;
  const billSubtotal = sum(lines.map((l) => l.subtotalCents)) + hostPoolSubtotal;

  const taxTotal = input.actualTaxCents ?? percentOf(billSubtotal, input.taxRate);
  const tipTotal = input.actualTipCents ?? percentOf(billSubtotal, input.tipRate);
  const weights = [...lines.map((l) => l.subtotalCents), hostPoolSubtotal];
  const taxParts = billSubtotal > 0 ? allocate(taxTotal, weights) : weights.map(() => 0);
  const tipParts = billSubtotal > 0 ? allocate(tipTotal, weights) : weights.map(() => 0);
  if (billSubtotal === 0 && (taxTotal > 0 || tipTotal > 0)) issues.push('Tax or tip entered but nothing was ordered.');

  lines.forEach((line, i) => {
    line.taxCents = taxParts[i];
    line.tipCents = tipParts[i];
    line.grossCents = line.subtotalCents + line.taxCents + line.tipCents;
  });
  const hostPool = hostPoolSubtotal + taxParts[lines.length] + tipParts[lines.length];

  // Secret Cover: the host absorbs it. It never moves cost onto anyone else.
  const cover = input.secretCover;
  for (const line of lines) {
    if (line.isHost) continue;
    if (cover.mode === 'guest' && cover.guestId === line.guestId) line.coveredCents = line.grossCents;
    if (cover.mode === 'percent') line.coveredCents = percentOf(line.grossCents, Math.min(cover.percentRate, 100_000));
    line.owesCents = line.grossCents - line.coveredCents;
  }
  if (cover.mode === 'guest' && !lines.some((l) => l.guestId === cover.guestId && !l.isHost)) {
    issues.push('Secret Cover points at a guest who is not coming. Pick someone else.');
  }

  const billTotal = billSubtotal + taxTotal + tipTotal;
  const coveredTotal = sum(lines.map((l) => l.coveredCents));
  const hostLine = lines.find((l) => l.isHost);
  const hostNet = (hostLine?.grossCents ?? 0) + coveredTotal + hostPool;
  const collect = sum(lines.filter((l) => !l.isHost).map((l) => l.owesCents));

  return {
    phase: final ? 'final' : 'estimate',
    lines,
    itemStats,
    billSubtotalCents: billSubtotal,
    taxCents: taxTotal,
    tipCents: tipTotal,
    billTotalCents: billTotal,
    unclaimedCents: unclaimedPool,
    hostPoolCents: hostPool,
    coveredTotalCents: coveredTotal,
    hostNetCents: hostNet,
    collectCents: collect,
    issues,
    balanced: collect + hostNet === billTotal,
  };
}

function addPlate(line            , item          , qty        , cents       )       {
  line.platesCents += cents;
  line.items.push({ itemId: item.id, name: item.name, kind: item.kind, qty, cents, splitWays: 1 });
}
