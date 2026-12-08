// GitHub Pages edition: the host's table. It lives in this browser; links bring answers in and carry shares out.
import { formatMoney, formatPercent, parseMoney, parsePercent } from '../core/money.js';
import {
  applyReply, decodeReply, decodeTable, earlyFor, encodeInvite, encodeTable, inviteMessage, MAX_GUESTS, MAX_ITEMS, nudgeMessage, removeGuest, seated, shareMessage, startBill,
  tableLedger, whereLine,
} from '../core/share.js';
import { cleanHandle, formatWhen, isLocalDateTime, parseMenuText } from '../core/text.js';
import { copy, cover, h, inviteUrl, newId, root, send, tableUrl, useTheme } from './dom.js';
import { allTables, dropTable, loadTable, saveTable } from './store.js';

const view = document.querySelector('[data-view]');
const planHref = new URL('new/', root).pathname;
let live = null; // re-reads the open table (another tab may have changed it)

// ---------- small pieces ----------

const card = (title, ...kids) => h('section', { class: 'card stack' }, h('h2', { tabindex: '-1' }, title), ...kids);
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint && h('small', {}, hint));
const fold = (label, ...kids) => h('details', {}, h('summary', { class: 'btn btn-ghost btn-sm' }, label), h('div', { class: 'stack pad-top' }, ...kids));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Two taps to do something that can't be undone. */
function sure(label, ask, act, name) {
  let armed = 0;
  const b = h('button', {
    type: 'button', class: 'btn-link', 'aria-label': name,
    onclick: () => {
      if (armed) return act();
      b.textContent = ask;
      if (name) b.setAttribute('aria-label', `${name}: ${ask}`);
      armed = setTimeout(() => {
        armed = 0;
        b.textContent = label;
        if (name) b.setAttribute('aria-label', name);
      }, 4000);
    },
  }, label);
  return b;
}

/** Replace a list without losing the keyboard's place: controls carry a data-key. */
function swap(box, ...kids) {
  const key = box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  box.replaceChildren(...kids.flat(2).filter(Boolean));
  if (key) box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

// ---------- every table on this device ----------

function showList(notice) {
  live = null;
  const tables = allTables();
  document.title = 'Your tables · Try Kabu';
  view.replaceChildren(...[
    h('h1', { class: 'display' }, 'Your tables'),
    notice && h('div', { class: 'notice notice-warn', role: 'alert' }, notice),
    tables.length
      ? h('section', { class: 'card' }, h('ul', { class: 'list' }, tables.map((t) => h('li', { class: 'item-row' },
        h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, t.plan.title), h('span', { class: 'item-sub' }, `${formatWhen(t.plan.startsAtLocal)} · ${t.plan.venueName}`)),
        h('a', { class: 'btn btn-sm btn-ghost', href: `#t${t.plan.id}`, 'aria-label': `Open ${t.plan.title}` }, 'Open')))))
      : h('section', { class: 'card stack' }, h('h2', {}, 'No tables on this device'),
        h('p', { class: 'muted' }, 'Tables stay in the browser where you planned them. If you planned one on another phone, open your private host link from there.')),
    h('p', {}, h('a', { class: 'btn btn-primary', href: planHref }, 'Plan a table')),
  ].filter(Boolean));
}

// ---------- a guest's answer, tapped by the host ----------

function showReply(r) {
  const t = loadTable(r.planId);
  if (!t) {
    showList(`That's ${r.name}'s answer, but the table it belongs to isn't in this browser. Open it on the phone and browser the host planned with.`);
    return;
  }
  live = null;
  useTheme(t.plan);
  document.title = `${r.name}'s answer · Try Kabu`;
  const yes = r.rsvp === 'yes';
  const problem = h('p', { class: 'hint', role: 'alert' });
  const save = () => {
    const fresh = loadTable(r.planId) ?? t;
    if (!applyReply(fresh, r)) problem.textContent = `This table already has ${MAX_GUESTS} guests. Remove someone first.`;
    else if (!saveTable(fresh)) problem.textContent = "Your browser wouldn't save that. Free up some space and try again.";
    else location.hash = `t${r.planId}`;
  };
  view.replaceChildren(card(yes ? `${r.name} is in` : `${r.name} can't make it`,
    h('p', { class: 'muted' }, `${t.plan.title} · ${formatWhen(t.plan.startsAtLocal)}`),
    h('button', { type: 'button', class: 'btn btn-primary btn-lg', onclick: save }, yes ? 'Add to the table' : 'Update the list'),
    h('p', {}, h('a', { href: `#t${r.planId}` }, 'Not now')), problem));
}

// ---------- a private host link, opened on a new device ----------

function showRestore(incoming) {
  live = null;
  useTheme(incoming.plan);
  const have = loadTable(incoming.plan.id);
  const what = (t) => `${count(t.guests.length, 'answer', 'answers')} and ${count(t.items.length, 'line', 'lines')} on the bill`;
  const problem = h('p', { class: 'hint', role: 'alert' });
  view.replaceChildren(card(have ? 'Replace this table?' : 'Bring your table here?',
    h('p', {}, h('strong', {}, incoming.plan.title), `: ${what(incoming)}.`),
    have && h('p', {}, `This browser already has it, with ${what(have)}. Replacing can't be undone.`),
    h('button', {
      type: 'button', class: 'btn btn-primary btn-lg',
      onclick: () => {
        // Replace, so the private link doesn't linger in the address bar.
        if (saveTable(incoming)) location.replace(`#t${incoming.plan.id}`);
        else problem.textContent = "Your browser wouldn't save that. Leave private browsing and try again.";
      },
    }, have ? 'Replace it' : 'Keep it on this device'),
    have && h('p', {}, h('a', { href: `#t${incoming.plan.id}` }, 'Keep what I have')), problem));
}

// ---------- one table ----------

function showTable(id, justTurnedOn = false) {
  let t = loadTable(id);
  if (!t) return showList("That table isn't in this browser. Open your private host link, or use the phone you planned with.");
  const p = () => t.plan;
  const link = () => inviteUrl(encodeInvite(p()));
  const split = p().billing === 'split';
  const saveProblem = h('div', { class: 'notice notice-warn', role: 'alert', hidden: true }, "Your browser wouldn't save that last change. Free up some space, then try it again.");

  /** Change the latest saved copy, so a second tab can't be overwritten with old data. */
  const change = (fn) => {
    t = loadTable(id) ?? t;
    fn(t);
    saveProblem.hidden = saveTable(t);
    refresh();
  };

  // --- invite ---
  const inviteStatus = h('p', { class: 'hint', role: 'status' });
  const inviteBox = h('input', { readonly: true, 'aria-label': 'Invite link', onfocus: () => inviteBox.select() });
  const inviteCard = card('Send the invite',
    inviteBox,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => send(inviteMessage(p(), link()), inviteStatus) }, 'Share the invite'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => copy(inviteMessage(p(), link()), inviteStatus) }, 'Copy it'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => send(nudgeMessage(p(), link()), inviteStatus) }, 'Send a reminder')),
    inviteStatus,
    h('p', { class: 'hint' }, 'Friends answer, then text you a link. Open it in this same browser and they join the list below.'),
    h('div', {}, h('a', { class: 'hint', href: '#', onclick: (ev) => { ev.preventDefault(); location.assign(link()); } }, 'See what they see')));

  // --- guests ---
  const seats = h('p', { class: 'sticker' });
  const guestList = h('ul', { class: 'list' });
  const guestName = h('input', { name: 'guest', maxlength: '40', autocomplete: 'off', placeholder: 'Sam' });
  const guestForm = h('form', {
    class: 'add-line',
    onsubmit: (ev) => {
      ev.preventDefault();
      const name = guestName.value.trim();
      if (!name || t.guests.length >= MAX_GUESTS) return guestName.focus();
      change((x) => x.guests.push({ id: newId('m-'), name, rsvp: 'yes', paid: false, early: 0 }));
      guestName.value = '';
      guestName.focus();
    },
  }, field('Add someone yourself', guestName), h('button', { class: 'btn btn-ghost' }, 'Add'));
  const guestCard = card("Who's coming", seats, guestList, guestForm);

  function drawGuests() {
    seats.textContent = `${seated(t).length} of ${p().capacity} seats taken`;
    swap(guestList,
      h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, p().hostName), h('span', { class: 'item-sub' }, 'Host'))),
      t.guests.map((g) => {
        const yes = g.rsvp === 'yes';
        return h('li', { class: 'item-row' },
          h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, g.name), h('span', { class: 'item-sub' }, yes ? 'Coming' : "Can't make it")),
          h('div', { class: 'item-tools' },
            h('button', {
              type: 'button', class: 'btn-link', 'data-key': `rsvp-${g.id}`, 'aria-label': `${g.name}: ${yes ? "mark as can't make it" : 'mark as coming'}`,
              onclick: () => change((x) => { const y = x.guests.find((z) => z.id === g.id); if (y) y.rsvp = yes ? 'no' : 'yes'; }),
            }, yes ? "Can't come" : 'Coming'),
            sure('Remove', 'Sure?', () => change((x) => removeGuest(x, g.id)), `Remove ${g.name}`)));
      }));
  }

  // --- the bill ---
  const itemList = h('ul', { class: 'list' });
  const itemName = h('input', { name: 'item', maxlength: '80', autocomplete: 'off', placeholder: 'Burrata' });
  const itemPrice = h('input', { name: 'price', inputmode: 'decimal', autocomplete: 'off', placeholder: '19.00' });
  const itemError = h('p', { class: 'hint', role: 'alert' });
  const itemForm = h('form', {
    class: 'add-line add-line-2',
    onsubmit: (ev) => {
      ev.preventDefault();
      const name = itemName.value.trim();
      const cents = parseMoney(itemPrice.value);
      let bad = null;
      if (!name) bad = [itemName, 'What was it?'];
      else if (cents === null || cents > 9_999_999) bad = [itemPrice, 'The price should look like 19.00.'];
      else if (t.items.length >= MAX_ITEMS) bad = [itemName, `A bill can have up to ${MAX_ITEMS} lines.`];
      itemError.textContent = bad ? bad[1] : '';
      if (bad) return bad[0].focus();
      change((x) => x.items.push({ id: newId('i-'), name, cents, who: [] }));
      itemName.value = '';
      itemPrice.value = '';
      itemName.focus();
    },
  }, field('On the bill', itemName), field('Price', itemPrice), h('button', { class: 'btn btn-ghost' }, 'Add'));
  const pasteBox = h('textarea', { placeholder: 'Burrata 19.00\nSteak frites 42\nSpritz 14', 'aria-label': 'Lines from the bill' });
  const pasteStatus = h('p', { class: 'hint', role: 'status' });
  const NOT_FOOD = /^(sub ?total|total|(sales )?tax|tip|gratuity|service charge|balance( due)?|amount due)$/i;
  const paste = fold('Add several at once',
    h('p', { class: 'hint' }, 'One line each: the name, then the price.'), pasteBox,
    h('button', {
      type: 'button', class: 'btn btn-ghost',
      onclick: () => {
        const rows = parseMenuText(pasteBox.value).filter((r) => !NOT_FOOD.test(r.name)).slice(0, Math.max(0, MAX_ITEMS - t.items.length));
        if (!rows.length) {
          pasteStatus.textContent = "We couldn't find any lines with prices.";
          return;
        }
        change((x) => x.items.push(...rows.map((r) => ({ id: newId('i-'), name: r.name, cents: r.priceCents, who: [] }))));
        pasteStatus.textContent = `Added ${count(rows.length, 'line', 'lines')}. Tax, tip and totals are left out: enter those below.`;
        pasteBox.value = '';
      },
    }, 'Add them'), pasteStatus);

  const editItem = (itemId, fn) => change((x) => {
    const item = x.items.find((i) => i.id === itemId);
    if (item) fn(item, x);
  });
  function drawItems() {
    const people = seated(t);
    const ids = people.map((x) => x.id);
    swap(itemList, t.items.length ? t.items.map((item) => {
      const who = item.who.filter((w) => ids.includes(w));
      const all = who.length === ids.length;
      const note = who.length > 1 ? `split ${who.length} ways` : who.length ? '' : 'nobody yet';
      return h('li', { class: 'bill-row' },
        h('div', { class: 'bill-head' },
          h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, item.name), h('span', { class: 'item-sub' }, [formatMoney(item.cents), note].filter(Boolean).join(' · '))),
          sure('Remove', 'Sure?', () => change((x) => { x.items = x.items.filter((i) => i.id !== item.id); }), `Remove ${item.name}`)),
        h('div', { class: 'wiz-chips', role: 'group', 'aria-label': `Who had ${item.name}` },
          people.map((x) => h('button', {
            type: 'button', class: 'chip-btn', 'data-key': `${item.id}-${x.id}`, 'aria-pressed': who.includes(x.id),
            onclick: () => editItem(item.id, (i) => { i.who = i.who.includes(x.id) ? i.who.filter((w) => w !== x.id) : [...i.who, x.id]; }),
          }, x.name)),
          people.length > 2 && h('button', {
            type: 'button', class: 'chip-btn chip-all', 'data-key': `${item.id}-all`, 'aria-pressed': all,
            onclick: () => editItem(item.id, (i, x) => { i.who = all ? [] : seated(x).map((s) => s.id); }),
          }, 'Everyone')));
    }) : h('li', { class: 'muted' }, 'Nothing yet. Add what was on the bill, then tap who had it.'));
  }

  // Amounts save as you type, so nothing on the page moves under your finger when you leave the box.
  function amount(label, key, rateText) {
    const error = h('small', { role: 'alert' });
    const input = h('input', {
      inputmode: 'decimal', autocomplete: 'off', placeholder: rateText, value: t[key] === null ? '' : (t[key] / 100).toFixed(2),
      oninput: () => {
        const v = input.value.trim();
        const cents = v === '' ? null : parseMoney(v);
        const bad = v !== '' && cents === null;
        error.textContent = bad ? 'Should look like 12.50.' : '';
        if (bad) input.setAttribute('aria-invalid', 'true');
        else {
          input.removeAttribute('aria-invalid');
          change((x) => { x[key] = cents; });
        }
      },
    });
    return h('label', { class: 'field' }, h('span', {}, label), input, error);
  }
  const unclaimed = h('select', { onchange: () => change((x) => { x.unclaimed = unclaimed.value; }) },
    h('option', { value: 'split_evenly', selected: t.unclaimed === 'split_evenly' }, 'Split across the table'),
    h('option', { value: 'host_covers', selected: t.unclaimed === 'host_covers' }, "It's on me"));

  // --- Secret Cover ---
  const coverPercent = h('input', {
    inputmode: 'decimal', placeholder: '20', value: t.cover.mode === 'percent' ? formatPercent(t.cover.percentRate).replace('%', '') : '',
    oninput: () => {
      const rate = parsePercent(coverPercent.value);
      if (rate) coverPercent.removeAttribute('aria-invalid');
      else coverPercent.setAttribute('aria-invalid', 'true');
      change((x) => { x.cover = rate ? { mode: 'percent', percentRate: rate } : { mode: 'none' }; });
    },
  });
  const percentField = field("Percent off everyone's share", coverPercent);
  const coverSelect = h('select', {
    onchange: () => {
      const v = coverSelect.value;
      const rate = parsePercent(coverPercent.value);
      percentField.hidden = v !== 'percent';
      change((x) => {
        if (v === 'percent') x.cover = rate ? { mode: 'percent', percentRate: rate } : { mode: 'none' };
        else x.cover = v ? { mode: 'guest', guestId: v } : { mode: 'none' };
      });
      if (v === 'percent') coverPercent.focus();
    },
  });
  percentField.hidden = t.cover.mode !== 'percent';
  let coverKey = null;
  function drawCover() {
    const guests = t.guests.filter((g) => g.rsvp === 'yes');
    const key = guests.map((g) => `${g.id}:${g.name}`).join('|');
    if (key === coverKey) return;
    coverKey = key;
    const now = t.cover.mode === 'guest' ? t.cover.guestId : percentField.hidden ? '' : 'percent';
    const gone = t.cover.mode === 'guest' && !guests.some((g) => g.id === now);
    coverSelect.replaceChildren(...[
      h('option', { value: '' }, 'Nobody'),
      guests.map((g) => h('option', { value: g.id, selected: g.id === now }, g.name)),
      gone && h('option', { value: now, selected: true }, 'Someone not coming'),
      h('option', { value: 'percent', selected: now === 'percent' }, 'A bit off for everyone'),
    ].flat().filter(Boolean));
  }

  const totals = h('div', { class: 'stack' });
  function drawTotals(l) {
    const row = (label, cents, total) => h('div', { class: total ? 'total' : '' }, h('dt', {}, label), h('dd', {}, formatMoney(cents)));
    totals.replaceChildren(...[
      h('dl', { class: 'breakdown' },
        row('On the bill', l.billSubtotalCents),
        row(t.taxCents === null ? `Tax, about ${formatPercent(t.taxRate)}` : 'Tax', l.taxCents),
        row(t.tipCents === null ? `Tip at ${formatPercent(t.tipRate)}` : 'Tip', l.tipCents),
        row('Total', l.billTotalCents, true)),
      l.billSubtotalCents > 0 && h('p', { class: 'hint' }, 'Check that the total matches your receipt before you send anything.'),
      l.unclaimedCents > 0 && h('div', { class: 'notice notice-warn' }, `${formatMoney(l.unclaimedCents)} has nobody's name on it yet. ${t.unclaimed === 'split_evenly' ? "For now it's split across the table." : "For now it's on you."}`),
      l.issues.map((i) => h('div', { class: 'notice notice-warn' }, i)),
    ].flat().filter(Boolean));
  }

  const billCard = card('The bill',
    h('p', { class: 'muted' }, "After the meal, copy in the receipt and tap who had what. A plate with two names is split between them."),
    itemList, itemForm, itemError, paste,
    h('div', { class: 'grid-2' }, amount('Tax on the receipt', 'taxCents', `About ${formatPercent(t.taxRate)}`), amount('Tip you left', 'tipCents', formatPercent(t.tipRate))),
    h('p', { class: 'hint' }, `In dollars. Until you type them, Kabu uses ${formatPercent(t.taxRate)} tax${t.taxSource ? ` (${t.taxSource})` : ''} and a ${formatPercent(t.tipRate)} tip.`),
    field('Anything nobody claims', unclaimed),
    field('Secret Cover: who are you treating?', coverSelect, "You pay for it. Nobody else's share goes up, and only you see this."), percentField,
    totals);

  // --- settle up ---
  const shareList = h('ul', { class: 'list' });
  const shareStatus = h('p', { class: 'hint', role: 'status' });
  const handle = (label, key, placeholder) => {
    const error = h('small', { role: 'alert' });
    const input = h('input', {
      value: t.handles[key] ?? '', placeholder, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
      oninput: () => {
        const v = input.value.trim();
        const clean = cleanHandle(key, v);
        error.textContent = v && !clean ? "That doesn't look right yet." : '';
        change((x) => {
          if (clean) x.handles[key] = clean;
          else delete x.handles[key];
        });
      },
    });
    return h('label', { class: 'field' }, h('span', {}, label), input, error);
  };
  const settleCard = card('Settle up',
    h('p', { class: 'muted' }, 'Add how you like to be paid, then send each friend their share.'),
    h('div', { class: 'grid-2' }, handle('Venmo', 'venmo', '@maya'), handle('Cash App', 'cashApp', '$maya'), handle('PayPal.me', 'paypal', 'maya'), handle('Zelle', 'zelle', 'Email or phone')),
    shareList, shareStatus,
    h('p', { class: 'hint' }, "Kabu never holds your money, so it can't see who paid. Mark people off as it lands."));
  function drawShares(l) {
    const lines = l.lines.filter((x) => !x.isHost);
    const host = l.lines.find((x) => x.isHost);
    swap(shareList, lines.length && l.billSubtotalCents > 0 ? [
      ...lines.map((x) => {
        const paid = !!t.guests.find((y) => y.id === x.guestId)?.paid;
        const early = earlyFor(t, x.guestId);
        const left = x.owesCents - early;
        const owed = left < 0 ? `You owe them ${formatMoney(-left)} back` : !x.owesCents ? 'Nothing to pay' : !left ? 'All settled' : paid ? 'Paid' : 'Not paid yet';
        const treat = x.treatCents ? `Treating you to ${formatMoney(x.treatCents)} · ` : '';
        const state = treat + (x.coveredCents ? [`${formatMoney(x.coveredCents)} on you`, left < 0 && owed].filter(Boolean).join(' · ') : early ? `${formatMoney(x.owesCents)} share, ${formatMoney(early)} already in · ${owed}` : owed);
        return h('li', { class: 'bill-row' },
          h('div', { class: 'bill-head' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, x.name), h('span', { class: 'item-sub' }, state)), h('strong', { class: 'owes' }, formatMoney(Math.max(0, left)))),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-key': `send-${x.guestId}`, 'aria-label': `Send ${x.name} their share`, onclick: () => send(shareMessage(t, x), shareStatus) }, 'Send'),
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'data-key': `copy-${x.guestId}`, 'aria-label': `Copy ${x.name}'s share`, onclick: () => copy(shareMessage(t, x), shareStatus) }, 'Copy'),
            left > 0 && h('button', {
              type: 'button', class: 'btn btn-sm btn-ghost', 'data-key': `paid-${x.guestId}`, 'aria-pressed': paid, 'aria-label': `${x.name} paid`,
              onclick: () => change((y) => { const z = y.guests.find((q) => q.id === x.guestId); if (z) z.paid = !z.paid; }),
            }, paid ? 'Paid ✓' : 'Mark paid')));
      }),
      h('li', { class: 'bill-row' }, h('div', { class: 'bill-head' },
        h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, `${host?.name ?? ''} (you)`), h('span', { class: 'item-sub' }, `You collect ${formatMoney(l.collectCents)} of ${formatMoney(l.billTotalCents)}`)),
        h('strong', { class: 'owes' }, formatMoney(l.hostNetCents)))),
    ] : h('li', { class: 'muted' }, "Once there are guests and a bill, everyone's share shows up here."));
  }

  // --- details ---
  const ed = {
    title: h('input', { maxlength: '80', required: true, value: p().title }),
    venueName: h('input', { maxlength: '80', required: true, value: p().venueName }),
    venueAddress: h('input', { maxlength: '160', value: p().venueAddress }),
    date: h('input', { type: 'date', required: true, value: p().startsAtLocal.slice(0, 10) }),
    time: h('input', { type: 'time', required: true, value: p().startsAtLocal.slice(11) }),
    capacity: h('input', { type: 'number', min: '2', max: '60', required: true, inputmode: 'numeric', value: String(p().capacity) }),
  };
  const edStatus = h('p', { class: 'hint', role: 'status' });
  const editCard = h('section', { class: 'card' }, fold('Change the details', h('form', {
    class: 'stack',
    onsubmit: (ev) => {
      ev.preventDefault();
      const startsAtLocal = `${ed.date.value}T${ed.time.value.slice(0, 5)}`;
      const [title, venueName, venueAddress] = ['title', 'venueName', 'venueAddress'].map((k) => ed[k].value.trim());
      if (!title || !venueName || !isLocalDateTime(startsAtLocal)) {
        edStatus.textContent = 'Fill in the name, the place, the date and the time.';
        return;
      }
      change((x) => Object.assign(x.plan, { title, venueName, venueAddress, startsAtLocal, capacity: Number(ed.capacity.value) }));
      edStatus.textContent = 'Saved. Links you already sent still show the old details, so share the invite again.';
    },
  },
  field('Name', ed.title), h('div', { class: 'grid-2' }, field('Date', ed.date), field('Time', ed.time)), field('Where', ed.venueName), field('Street address', ed.venueAddress), field('Seats', ed.capacity),
  h('button', { class: 'btn btn-primary' }, 'Save'), edStatus)));

  // --- safekeeping ---
  const keepStatus = h('p', { class: 'hint', role: 'status' });
  const keepCard = h('section', { class: 'card private stack' }, h('h2', {}, 'Keep it safe'),
    h('p', { class: 'muted' }, 'This table lives only in this browser, and some browsers clear saved data if you stay away for a week. Save your private host link in your notes: it brings back everything up to now, on any phone.'),
    h('div', { class: 'row' },
      h('button', {
        type: 'button', class: 'btn btn-ghost',
        onclick: async () => {
          await copy(tableUrl(encodeTable(loadTable(id) ?? t)), keepStatus);
          if (keepStatus.textContent.startsWith('Copied')) keepStatus.textContent = 'Copied. Keep it private: it holds your guest list, the bill, Secret Cover and how you get paid.';
        },
      }, 'Copy my private host link'),
      sure('Delete this table', 'Delete for good?', () => {
        dropTable(id);
        location.hash = '';
      })),
    keepStatus);

  const inviteOnly = h('section', { class: 'card stack' }, h('h2', {}, 'Just the invite, for now'), h('p', { class: 'muted' }, 'Want Kabu to work out who owes what after all?'),
    h('button', {
      type: 'button', class: 'btn btn-primary',
      onclick: () => {
        const fresh = loadTable(id) ?? t;
        startBill(fresh);
        saveTable(fresh);
        showTable(id, true);
      },
    }, 'Split the bill with Kabu'));

  // --- put it together ---
  inviteCard.dataset.part = 'invite';
  keepCard.dataset.part = 'keep';
  const head = h('div', {});
  let headKey = '';
  function refresh() {
    document.title = `${p().title} · Try Kabu`;
    const face = JSON.stringify(p());
    if (face !== headKey) head.replaceChildren(cover(p(), 'Your table', formatWhen(p().startsAtLocal), whereLine(p())));
    headKey = face;
    inviteBox.value = link();
    drawGuests();
    if (!split) return;
    const l = tableLedger(t);
    drawItems();
    drawCover();
    drawTotals(l);
    drawShares(l);
  }
  live = () => {
    const fresh = loadTable(id);
    if (!fresh || JSON.stringify(fresh) === JSON.stringify(t)) return;
    t = fresh;
    refresh();
  };

  useTheme(p());
  view.replaceChildren(head, saveProblem, inviteCard, guestCard, ...(split ? [billCard, settleCard] : [inviteOnly]), editCard, keepCard, h('p', { class: 'center' }, h('a', { href: '#' }, 'All your tables')));
  refresh();
  if (justTurnedOn) billCard.querySelector('h2')?.focus();
}

// ---------- which screen ----------

function start() {
  const code = location.hash.slice(1);
  const open = /^t([a-z0-9]{6,20})$/.exec(code);
  if (open) return showTable(open[1]);
  const reply = decodeReply(code);
  if (reply) return showReply(reply);
  const incoming = decodeTable(code);
  if (incoming) return showRestore(incoming);
  showList(code ? 'That link is missing a piece. It may have been cut off: ask for it again and open the whole thing.' : '');
}
window.addEventListener('hashchange', () => {
  start();
  window.scrollTo(0, 0);
});
window.addEventListener('storage', () => live?.());
document.addEventListener('visibilitychange', () => { if (!document.hidden) live?.(); });
start();
