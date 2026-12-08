// Concept preview: the host's side. All their tables, and one table with guests, menu, order and chip-ins.
import { billFromPicks, confirmChip, dropGuest, flipMask, masked, orderLines, orderMessage, pickDish, saveSeat, say, setMystery, setPlate } from '../core/party.js';
import { formatMoney } from '../core/money.js';
import { HOST_ID, removeGuest, seated, whereLine } from '../core/share.js';
import { cleanHandle, formatWhen } from '../core/text.js';
import { TONE_INFO, TONES, voice } from '../core/voice.js';
import { copy, cover, h, newId, send, useTheme } from '../static/dom.js';
import { all, billUrl, guestUrl, load, planUrl, sendUrl, session, signinUrl, signOut, today, update } from './cloud.js';
import { discover } from './discover.js';
import { menuCard, menuEditor, menuStyle, plateChoice } from './menu.js';
import { tableSky } from './say.js';

const view = document.querySelector('[data-view]');
const id = /^#([a-z0-9]{6,20})$/.exec(location.hash)?.[1] ?? '';
const card = (title, ...kids) => h('section', { class: 'card stack' }, h('h2', {}, title), ...kids);

function showList() {
  const tables = all();
  view.replaceChildren(
    h('div', { class: 'row between' }, h('h1', { class: 'display' }, 'Your tables'), h('a', { class: 'btn btn-primary', href: planUrl() }, tables.length ? 'Plan another' : 'Plan a table')),
    ...[['Coming up', tables.filter((x) => x.table.plan.startsAtLocal.slice(0, 10) >= today()).reverse()], ['Been there', tables.filter((x) => x.table.plan.startsAtLocal.slice(0, 10) < today())]]
      .filter(([, some]) => some.length).map(([name, some]) => card(name, h('ul', { class: 'list' }, some.map(({ table: t }) => h('li', { class: 'item-row' },
        h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, t.plan.title), h('span', { class: 'item-sub' }, `${formatWhen(t.plan.startsAtLocal)} · ${t.plan.venueName}`)),
        h('div', { class: 'row' }, h('a', { class: 'btn btn-sm btn-ghost', href: `#${t.plan.id}`, 'aria-label': `Open ${t.plan.title}` }, 'Open'), h('a', { class: 'btn btn-sm btn-ghost', href: planUrl(t.plan.id), 'aria-label': `Plan another like ${t.plan.title}` }, 'Do it again'))))))),
    ...(tables.length ? [] : [card('Nothing planned yet', h('p', { class: 'muted' }, 'Your first table takes about a minute.'))]),
    discover({ title: 'What are we doing next?' }),
    h('p', { class: 'center hint' }, `Signed in with ${session().label}. `, h('button', { type: 'button', class: 'btn-link', onclick: () => { signOut(); location.assign(signinUrl()); } }, 'Sign out')));
}

function showTable() {
  let { table, party } = load(id);
  const p = table.plan;
  const split = p.billing === 'split';
  let editing = false;
  const change = (fn, redraw = true) => {
    update(id, fn);
    ({ table, party } = load(id));
    if (redraw) draw();
  };
  const status = () => h('p', { class: 'hint', role: 'status' });

  // --- invite ---
  const inviteStatus = status();
  const text = (url = sendUrl(p)) => voice(party.tone, { host: p.hostName })('message', { title: p.title, when: formatWhen(p.startsAtLocal), venue: p.venueName, url }).trim();
  const tones = TONES.map((tone) => h('button', { type: 'button', class: 'chip-btn', onclick: () => change((_t, x) => { x.tone = tone; }) }, TONE_INFO[tone].name));
  const preview = h('p', { class: 'invite-text', 'aria-live': 'polite' });
  function drawTone() {
    tones.forEach((b, i) => b.setAttribute('aria-pressed', String(TONES[i] === party.tone)));
    preview.textContent = text('');
  }
  const invite = card('Send the invite', h('div', { class: 'field' }, h('span', { id: 'tone-label' }, 'How should it sound?'), h('div', { class: 'wiz-chips', role: 'group', 'aria-labelledby': 'tone-label' }, tones)), preview, h('input', { readonly: true, 'aria-label': 'Invite link', value: sendUrl(p) }),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: () => send(text(), inviteStatus) }, 'Share the invite'), h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => copy(text(), inviteStatus) }, 'Copy it'),
      h('a', { class: 'btn btn-ghost', href: guestUrl(id), target: '_blank' }, 'See it as a guest')), inviteStatus, h('p', { class: 'hint' }, 'Friends answer, then send you a link. Tap it here to add them to your table.'));

  // --- the host orders first ---
  const firstMenu = h('div', { class: 'stack' });
  const go = (label, kind, onclick) => h('button', { type: 'button', class: `btn ${kind}`, onclick }, label);
  const ready = () => { change((_t, x) => { x.ready = true; }); invite.querySelector('h2').scrollIntoView({ block: 'center' }); invite.querySelector('.btn-primary').focus({ preventScroll: true }); };
  const firstNext = h('div', { class: 'step-bar' });
  const first = card(`You first, ${p.hostName}. What are you having?`, h('p', { class: 'muted' }, 'Order before the invite goes out, and everyone builds from yours. (And you never know who might want to treat you.)'), firstMenu, firstNext);
  const order1 = () => menuCard(p, party.menu, {
    look: party.look, picks: party.hostPicks, prices: true,
    onPick: (d) => change((t, x) => pickDish(t, x, HOST_ID, d)),
  });

  // --- boxes that redraw ---
  const guests = h('div', { class: 'stack' });
  const menu = h('div', { class: 'stack' });
  const order = h('div', { class: 'stack' });
  const chips = h('div', { class: 'stack' });
  const orderStatus = status();

  function drawGuests() {
    guests.replaceChildren(h('p', { class: 'sticker' }, `${seated(table).length} of ${p.capacity} seats taken`),
      h('ul', { class: 'list' },
        h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, p.hostName), h('span', { class: 'item-sub' }, 'Host'))),
        table.guests.map((g) => {
          const x = party.extras.find((y) => y.guestId === g.id);
          const bits = [g.rsvp === 'yes' ? 'Coming' : "Can't make it", g.rsvp === 'yes' && masked(party, g.id) && 'a mystery to the others', x?.shared && x.picks.length && `${x.picks.length} ${x.picks.length === 1 ? 'pick' : 'picks'} shared`].filter(Boolean);
          return h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, g.name), h('span', { class: 'item-sub' }, bits.join(' · '))),
            g.rsvp === 'yes' && h('button', { type: 'button', class: 'btn-link', 'data-key': `mask-${g.id}`, 'aria-label': `${masked(party, g.id) ? 'Reveal' : 'Hide'} ${g.name}`, onclick: () => change((_t, y) => flipMask(y, g.id)) }, masked(party, g.id) ? 'Reveal' : 'Hide'),
            h('button', { type: 'button', class: 'btn-link', 'aria-label': `Remove ${g.name}`, onclick: () => change((t, y) => { removeGuest(t, g.id); dropGuest(y, g.id); }) }, 'Remove'));
        }),
        party.invited.map((name) => h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, name), h('span', { class: 'item-sub' }, "Hasn't answered yet")),
          h('button', { type: 'button', class: 'btn-link', 'aria-label': `Remove ${name}`, onclick: () => change((_t, y) => { y.invited = y.invited.filter((z) => z !== name); }) }, 'Remove')))));
  }
  const seatName = h('input', { maxlength: '40', autocomplete: 'off', placeholder: 'Sam' });
  const seatStatus = status();
  const seatForm = h('form', {
    class: 'add-line',
    onsubmit: (ev) => {
      ev.preventDefault();
      let ok = false;
      const name = seatName.value.trim();
      if (name) change((t, x) => { ok = saveSeat(t, x, name); });
      seatStatus.textContent = !name ? '' : ok ? `Saved. ${name} can pick that name on the invite.` : `${name} is already on the list.`;
      if (ok) seatName.value = '';
      seatName.focus();
    },
  }, h('label', { class: 'field' }, h('span', {}, "Who are you expecting?"), seatName), h('button', { class: 'btn btn-ghost' }, 'Add'));
  const style = menuStyle(party.look, (look) => change((_t, x) => { x.look = look; }));

  function drawMenu() {
    style.hidden = editing || !party.menu.length;
    if (editing) return; // the editor keeps its own state
    const lines = orderLines(table, party);
    menu.replaceChildren(...[
      party.menu.length
        ? [h('p', { class: 'muted' }, 'This is how guests see it. Tap your own favorites too.'),
          menuCard(p, party.menu, {
            look: party.look, picks: party.hostPicks, prices: true, fans: (d) => lines.find((l) => l.dish.id === d.id)?.who.map((w) => w.name).join(', '),
            under: (d) => party.hostPicks.includes(d.id) && plateChoice(table, party, HOST_ID, d, (plate) => change((_t, x) => setPlate(x, HOST_ID, d.id, plate))),
            onPick: (d) => change((t, x) => pickDish(t, x, HOST_ID, d)),
          })]
        : h('p', { class: 'muted' }, "Add the restaurant's menu, and guests can peek and pick before the night."),
      h('div', {}, h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => edit() }, party.menu.length ? 'Edit the menu' : 'Add the menu')),
    ].flat());
  }
  function edit() {
    editing = true;
    style.hidden = true;
    let draft = party.menu;
    // Saved on Done, so retyping a name halfway doesn't drop anyone's picks.
    const done = () => {
      editing = false;
      change((_t, x) => {
        x.menu = draft;
        const ids = new Set(draft.map((d) => d.id));
        x.hostPicks = x.hostPicks.filter((d) => ids.has(d));
        x.extras.forEach((y) => { y.picks = y.picks.filter((d) => ids.has(d)); });
      });
    };
    menu.replaceChildren(menuEditor(party.menu, () => p.occasion, (m) => { draft = m; }), h('div', {}, h('button', { type: 'button', class: 'btn btn-primary', onclick: done }, 'Done')));
  }

  function drawOrder() {
    const lines = orderLines(table, party);
    order.replaceChildren(...(lines.length ? [
      h('p', { class: 'muted' }, 'What everyone shared, ready to send. Names stay with you.'),
      h('ul', { class: 'list' }, lines.map((l) => h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, `${l.qty} × ${l.dish.name}`), h('span', { class: 'item-sub' }, `${l.dish.kind === 'shared' ? 'To share: ' : ''}${l.dish.kind === 'shared' && l.qty > 1 ? l.plates.map((ids) => ids.map((x) => l.who.find((w) => w.id === x)?.name).join(', ')).join(' / ') : l.who.map((w) => w.name).join(', ')}`))))),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => send(orderMessage(table, party), orderStatus) }, 'Send to the restaurant'),
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => copy(orderMessage(table, party), orderStatus) }, 'Copy it')),
    ] : [h('p', { class: 'muted' }, 'As guests share their picks, the order builds itself here.')]));
  }

  function drawChips() {
    const rows = table.guests.filter((g) => g.rsvp === 'yes' || g.early > 0).map((g) => ({ g, x: party.extras.find((y) => y.guestId === g.id) }));
    const inCents = rows.reduce((a, r) => a + r.g.early, 0);
    const word = { sent: (x) => `Says they sent ${formatMoney(x.chipCents)}`, confirmed: (x) => `${formatMoney(x.chipCents)} is in`, later: () => 'Settling up that day' };
    chips.replaceChildren(...(party.chipIn ? [
      inCents > 0 && h('p', { class: 'sticker' }, `${formatMoney(inCents)} in so far`),
      h('ul', { class: 'list' }, rows.length ? rows.map(({ g, x }) => h('li', { class: 'item-row' },
        h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, g.name), h('span', { class: 'item-sub' }, word[x?.chip]?.(x) ?? "Hasn't said")),
        x?.chip === 'sent' && h('button', { type: 'button', class: 'btn btn-sm btn-primary', 'aria-label': `Got it from ${g.name}`, onclick: () => change((t, y) => confirmChip(t, y, g.id, true)) }, 'Got it'),
        x?.chip === 'confirmed' && h('button', { type: 'button', class: 'btn-link', 'aria-label': `Undo ${g.name}`, onclick: () => change((t, y) => confirmChip(t, y, g.id, false)) }, 'Undo')))
        : h('li', { class: 'muted' }, 'Nobody yet.')),
    ].filter(Boolean) : []));
  }

  const handle = (label, key, placeholder) => {
    const error = h('small', { role: 'alert' });
    const input = h('input', {
      value: table.handles[key] ?? '', placeholder, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
      oninput: () => {
        const clean = cleanHandle(key, input.value);
        error.textContent = input.value.trim() && !clean ? "That doesn't look right yet." : '';
        change((t) => { if (clean) t.handles[key] = clean; else delete t.handles[key]; }, false);
      },
    });
    return h('label', { class: 'field' }, h('span', {}, label), input, error);
  };
  const handles = h('div', { class: 'grid-2' }, handle('Venmo', 'venmo', '@maya'), handle('Cash App', 'cashApp', '$maya'), handle('PayPal.me', 'paypal', 'maya'), handle('Zelle', 'zelle', 'Email or phone'));
  const toggle = h('input', { type: 'checkbox', checked: party.chipIn, onchange: () => { handles.hidden = !toggle.checked; change((_t, x) => { x.chipIn = toggle.checked; }); } });
  handles.hidden = !party.chipIn;
  const treatable = h('input', { type: 'checkbox', checked: party.treatable, onchange: () => change((_t, x) => { x.treatable = treatable.checked; }) });
  const chipCard = card('Chip-ins', h('label', { class: 'radio' }, toggle, 'Guests may chip in early'),
    h('p', { class: 'hint' }, "It's a gentle offer, never a bill. From 8 seats up, the invite explains why it helps you. Whatever arrives comes off that guest's share."), handles, chips,
    h('label', { class: 'radio' }, treatable, 'Friends may treat me'), h('p', { class: 'hint' }, "If someone wants to get your tab, or a piece of it, they can. You won't know until the bill comes."));

  const bill = card('After the meal',
    h('p', { class: 'muted' }, 'Split the real bill. You can start from what everyone picked.'),
    h('div', { class: 'row' }, h('a', { class: 'btn btn-primary', href: billUrl(id) }, 'Split the bill'),
      h('button', {
        type: 'button', class: 'btn btn-ghost',
        onclick: () => {
          if (!table.items.length) change((t, x) => { t.items = billFromPicks(t, x, () => newId('i-')); });
          location.assign(billUrl(id));
        },
      }, 'Start from the picks')));

  const sky = tableSky({ plan: p, tone: party.tone, v: voice(party.tone, { host: p.hostName }), meId: HOST_ID, onSay: (who, text) => change((_t, x) => say(x, who, text, Date.now())), onMystery: () => change((_t, x) => setMystery(x, !(x.mystery || x.flips.length))) });
  const menuBox = card('The menu', menu, style);

  function draw() {
    const key = document.activeElement?.dataset?.key;
    const ordering = party.menu.length > 0 && !party.ready;
    first.hidden = !ordering;
    for (const el of view.children) if (el !== first && !el.classList.contains('cover')) el.hidden = ordering; // one thing at a time
    if (!ordering) firstMenu.replaceChildren();
    else {
      firstMenu.replaceChildren(order1());
      firstNext.replaceChildren(go("I'll order there", 'btn-ghost', ready), ...(party.hostPicks.length ? [go("That's my order", 'btn-primary', ready)] : []));
    }
    drawTone();
    drawGuests();
    drawMenu();
    drawOrder();
    drawChips();
    sky.update(table, party);
    if (key) view.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
  useTheme(p);
  document.title = `${p.title} · Try Kabu`;
  view.replaceChildren(...[
    cover(p, 'Your table', formatWhen(p.startsAtLocal), whereLine(p)), first, invite, sky.el, card("Who's coming", guests, seatForm, seatStatus), menuBox, card('For the restaurant', order, orderStatus), ...(split ? [chipCard, bill] : []),
    h('p', { class: 'center' }, h('a', { href: location.pathname }, 'All your tables'), ' · ', h('a', { href: planUrl(id) }, 'Plan another like this')),
  ]);
  draw();
  window.addEventListener('storage', () => {
    const fresh = load(id);
    if (!fresh) return;
    ({ table, party } = fresh);
    draw();
  });
}

window.addEventListener('hashchange', () => location.reload());
if (!session()) location.replace(signinUrl(id));
else if (load(id)) showTable();
else showList();
