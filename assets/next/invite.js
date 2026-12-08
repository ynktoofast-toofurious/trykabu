// Concept preview: the guest's side. Are you in, where do we reach you, what are you having, any words: then you're done.
// Everything after the RSVP takes one tap to skip, and anything about money waits on the party's page until they feel like it.
import { claimSeat, estimate, extrasFor, faces, forksOn, hostTab, isBigTable, markFor, masked, nameClash, nameHits, pickDish, platesOf, say, setPlate, sleepsUntil, treat, treatLeft, treatOf, wrapUp } from '../core/party.js';
import { formatMoney, parseMoney } from '../core/money.js';
import { applyReply, decodeInvite, HOST_ID, seated, whereLine } from '../core/share.js';
import { formatWhen, payLinks } from '../core/text.js';
import { voice } from '../core/voice.js';
import { calendarButton, cover, h, newId, useTheme } from '../static/dom.js';
import { hostUrl, load, me as loadMe, meUrl, planUrl, profile, saveMe, saveProfile, signOutGuest, today, update } from './cloud.js';
import { contactForm } from './contact.js';
import { nudge } from './discover.js';
import { magic } from './magic.js';
import { drawMark } from './marks.js';
import { menuCard, plateChoice } from './menu.js';
import { tableSky, wordsField } from './say.js';

const view = document.querySelector('[data-view]');
// Today's invite links (from the bill page) work here too.
const id = /^#([a-z0-9]{6,20})$/.exec(location.hash)?.[1] ?? decodeInvite(location.hash.slice(1))?.id ?? '';

/** The table logo, with one seat filled per person. */
function tableLogo(people) {
  const el = document.getElementById('table-logo').content.firstElementChild.cloneNode(true);
  el.querySelectorAll('.tl-seat').forEach((s, i) => s.classList.toggle('is-seated', i < people));
  return el;
}

function missing() {
  view.replaceChildren(h('section', { class: 'card stack' }, h('h1', { class: 'display' }, 'No party here'), h('p', { class: 'muted' }, 'The link may have been cut off, or the party is on another phone. Ask your host to send the invite again.')));
}

const NUDGE_AFTER = 7500; // ms after the finale, so there's time to enjoy the view
const AWAY = 10 * 60_000; // gone this long, a guest who said yes comes back to the party, not to a question
const LANDING = ['finale', 'done'];
const calmly = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

function start() {
  let { table, party } = load(id);
  let me = loadMe(id); // { guestId, name, stage }
  let showPrices = false;
  let lastTap = null;
  let moved = false;
  const p = table.plan;
  const host = p.hostName;
  const split = p.billing === 'split';
  /** The party's voice, as the host set it. */
  const v = (line, words) => voice(party.tone, { host, name: me?.name ?? '' })(line, words);
  let mySky = null;
  let curtain = false; // the finale is playing
  const head = h('div', {});
  const sky = h('div', { class: 'sky-slot', hidden: true });
  const stage = h('div', { class: 'stack step-stage' });
  const foot = h('div', { class: 'stack' });

  const extras = () => extrasFor(party, me.guestId);
  const change = (fn) => {
    update(id, (t, x) => fn(t, extrasFor(x, me.guestId), x));
    ({ table, party } = load(id));
  };
  const go = (to) => {
    // The first time someone's done, they get the finale. After that, just their plan.
    const finale = to === 'done' && !me.finished;
    me = { ...me, stage: finale ? 'finale' : to, finished: me.finished || finale, at: Date.now() };
    saveMe(id, me);
    moved = true;
    curtain = finale;
    draw();
    if (finale && wrapUp(table, party, me.guestId)) {
      stage.querySelector('.recap-card')?.classList.add('is-waiting'); // until the curtain lifts
      magic({
        logo: tableLogo(0), people: seated(table).length, mark: markFor(p.themeId, party.look), lines: [v('pulling'), v('yours')], calm: party.tone === 'polished',
        beforeEnd: () => {
          const recap = stage.querySelector('.recap-card');
          recap?.classList.remove('is-waiting');
          recap?.classList.add('is-fresh');
          curtain = false;
          mySky?.arrive();
        },
      }).then(() => setTimeout(popUp, NUDGE_AFTER));
    }
  };

  /** "What's next?", once, and only if they're still enjoying the moment. */
  function popUp() {
    if (me?.nudged || !LANDING.includes(me?.stage)) return;
    if (document.hidden) return document.addEventListener('visibilitychange', popUp, { once: true });
    if (document.activeElement instanceof HTMLInputElement) return void setTimeout(popUp, NUDGE_AFTER); // mid-sentence
    me = { ...me, nudged: true };
    saveMe(id, me);
    nudge(p, v, (hadFocus) => { if (hadFocus) stage.querySelector('h2')?.focus({ preventScroll: true }); });
  }

  // The whole way through: at most these. Whatever's left shows as dots.
  const begin = () => (party.menu.length ? 'menu' : 'words');
  function dots() {
    const path = [...(me.asked ? ['confirm'] : []), ...(party.menu.length ? ['menu'] : []), 'words'];
    const at = path.indexOf(me.stage);
    return !me.finished && path.length > 1 && h('p', { class: 'dots' }, h('span', { class: 'sr-only' }, `Step ${at + 1} of ${path.length}`), path.map((_s, i) => h('span', { class: `dot-step${i <= at ? ' is-on' : ''}`, 'aria-hidden': 'true' })));
  }

  const card = (title, ...kids) => h('section', { class: 'card stack step-card' }, h('h2', { tabindex: '-1' }, title), ...kids);
  const yes = (label, onclick) => h('button', { type: 'button', class: 'btn btn-primary btn-lg', onclick }, label);
  const no = (label, onclick) => h('button', { type: 'button', class: 'btn btn-ghost btn-lg', onclick }, label);
  const pair = (...kids) => h('div', { class: 'pair' }, ...kids);
  const guess = () => estimate(table, party, me.guestId);

  /** Promise some of the host's tab, or 0 to take it back. If someone was quicker, say so. */
  function give(cents) {
    let got = 0;
    change((t, _x, y) => { got = treat(t, y, me.guestId, cents, Date.now()); });
    go(got < cents ? 'beaten' : 'done');
  }

  const row = (label, value, button, to) => h('li', { class: 'item-row' }, h('div', { class: 'item-main' }, h('span', { class: 'item-sub' }, label), h('span', { class: 'item-name' }, value)), button && h('button', { type: 'button', class: 'btn-link', 'aria-label': `${button}: ${label}`, onclick: () => go(to) }, button));

  /** What they can still do, if they feel like it. Never in the way of taking a seat. */
  function whenever() {
    const x = extras();
    // Someone joined a plate they paid for: their part dropped, and the difference is theirs.
    const ahead = x.picks.length ? Math.max(0, x.chipCents - guess().totalCents) : 0;
    const extra = ahead ? ` You're about ${formatMoney(ahead)} ahead now. It comes back to you when the bill is in.` : '';
    const chips = { later: v('chipLater'), sent: `You sent ${formatMoney(x.chipCents)}. ${host} will confirm it.${extra}`, confirmed: `${formatMoney(x.chipCents)} in. Thank you!${extra}` };
    const [left, mine, tab] = [treatLeft(table, party, me.guestId), treatOf(party, me.guestId), hostTab(table, party)];
    const money = { left: formatMoney(left), mine: formatMoney(mine) };
    const secret = party.revealed ? mine > 0 && [v('tabKnown', money)]
      : mine ? [v('tabMine', money), 'Change']
      : tab > 0 && left >= 100 ? [v('tabOpen', money), v('listen')]
      : tab > 0 && party.treats.length > 0 && [v('tabTaken')];
    const rows = [
      split && party.chipIn && row('Your part', chips[x.chip] ?? v(isBigTable(table) ? 'chipBig' : 'chipSmall'), { none: v('chipGo'), confirmed: '' }[x.chip] ?? 'Change', x.chip === 'sent' ? 'pay' : 'chip'),
      secret && row('Our secret', secret[0], secret[1], 'treat'),
    ].filter(Boolean);
    return rows.length > 0 && h('section', { class: 'card stack whenever' }, h('h2', {}, v('extras')), h('p', { class: 'muted' }, v('extrasMore')), h('ul', { class: 'list' }, rows));
  }

  const screens = {
    ask() {
      let mine = me?.guestId ?? null;
      let hits = [];
      let at = -1;
      const input = h('input', {
        name: 'name', required: true, maxlength: '40', autocomplete: 'off', placeholder: v('nameHint'), value: me?.name ?? profile()?.name ?? '',
        role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': false, 'aria-controls': 'name-list',
      });
      // Already on the list? Pick yourself, so nobody gets two seats.
      const list = h('ul', { id: 'name-list', class: 'name-list', role: 'listbox', 'aria-label': 'Already on the list', hidden: true });
      const note = h('div', { class: 'stack name-note', role: 'status' });
      const reply = (...kids) => note.replaceChildren(...kids);
      const line = (text) => h('p', { class: 'hint' }, text);
      const choose = (hit) => {
        input.value = hit.name;
        mine = hit.guestId ?? mine;
        hits = [];
        drawList();
        reply(line(v(hit.guestId ? 'again' : 'found', { name: hit.name })));
      };
      function drawList() {
        list.hidden = !hits.length;
        input.setAttribute('aria-expanded', String(hits.length > 0));
        if (at >= 0 && hits[at]) input.setAttribute('aria-activedescendant', `name-${at}`);
        else input.removeAttribute('aria-activedescendant');
        list.replaceChildren(...hits.map((x, i) => h('li', { id: `name-${i}`, role: 'option', class: 'name-hit', 'aria-selected': i === at, onmousedown: (ev) => ev.preventDefault(), onclick: () => choose(x) },
          h('strong', {}, x.name), h('span', { class: 'item-sub' }, x.guestId ? "Already answered. That's me" : "That's me"))));
      }
      input.addEventListener('input', () => {
        mine = me?.guestId ?? null;
        at = -1;
        hits = nameHits(table, party, input.value).filter((x) => !me || !x.guestId);
        reply();
        drawList();
      });
      input.addEventListener('keydown', (ev) => {
        if (!hits.length) return;
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') at = ev.key === 'ArrowDown' ? (at + 1) % hits.length : (at <= 0 ? hits.length : at) - 1;
        else if (ev.key === 'Escape') hits = [];
        else if (ev.key === 'Enter' && at >= 0) {
          ev.preventDefault();
          return choose(hits[at]);
        } else return;
        ev.preventDefault();
        drawList();
      });
      const another = (name) => { reply(line(v('another', { name }))); input.focus(); };
      return h('form', {
        class: 'card stack step-card',
        onsubmit: (ev) => {
          ev.preventDefault();
          const name = input.value.trim();
          if (!name) return input.focus();
          hits = [];
          drawList();
          const clash = nameClash(table, name, mine);
          if (clash && (me || clash.guestId === HOST_ID)) return another(name);
          if (clash) {
            return reply(h('p', {}, v('taken', { name: clash.name })),
              h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-sm btn-primary', onclick: () => choose(clash) }, "That's me"), h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => another(name) }, `I'm a different ${name}`)));
          }
          const rsvp = ev.submitter?.value === 'no' ? 'no' : 'yes';
          const to = rsvp === 'no' ? 'no' : me?.finished ? 'done' : profile() ? begin() : 'confirm';
          me = { ...me, guestId: mine ?? newId('g-'), name, stage: to, asked: to === 'confirm' };
          change((t, _x, y) => {
            applyReply(t, { planId: id, guestId: me.guestId, name, rsvp });
            claimSeat(y, name);
          });
          go(me.stage);
        },
      },
      h('h2', { tabindex: '-1' }, v('ask')), h('div', { class: 'name-box' }, h('label', { class: 'field' }, h('span', {}, v('nameField')), input), list), note,
      pair(h('button', { class: 'btn btn-primary btn-lg', value: 'yes' }, v('yes')), h('button', { class: 'btn btn-ghost btn-lg', value: 'no' }, v('no'))));
    },

    // Confirming makes the profile. The seat is already saved, so skipping costs nothing.
    confirm: () => h('section', { class: 'card stack step-card' }, dots(), h('h2', { tabindex: '-1' }, v('confirm')), contactForm({
      button: () => v('confirmGo'),
      lead: () => v('confirmLead'),
      fine: (by) => `Mock-up: nothing is sent or saved. ${by === 'phone' ? 'For real, texts would only be about your parties. Message and data rates may apply.' : 'For real, emails would only be about your parties.'}`,
      onDone: (label) => { saveProfile({ name: me.name, label }); go(begin()); },
      skip: h('button', { type: 'button', class: 'btn btn-ghost btn-block', onclick: () => go(begin()) }, v('confirmSkip')),
    })),

    no: () => card(v('missed'), h('p', { class: 'muted' }, v('missedMore')), no(v('changed'), () => go('ask'))),

    // Pick, see what it comes to, and choose who sees it, all in one place.
    menu() {
      const n = extras().picks.length;
      const finish = (shared) => { change((_t, x) => { x.shared = shared && x.picks.length > 0; }); go(me.finished ? 'done' : 'words'); };
      const choose = (label, kind, shared) => h('button', { type: 'button', class: `btn ${kind}`, 'data-key': `menu-${shared ? 'pass' : 'keep'}`, onclick: () => finish(shared) }, label);
      return h('div', { class: 'stack' }, dots(),
        h('h2', { class: 'step-title', tabindex: '-1' }, v('menu')),
        h('p', { class: 'muted' }, v('menuMore')),
        menuCard(p, party.menu, {
          look: party.look, picks: extras().picks, prices: showPrices, pop: lastTap,
          fans: (d) => {
            if (d.kind !== 'shared') return '';
            const others = platesOf(table, party, d.id, me.guestId).flatMap((x) => x.who).length;
            if (!extras().picks.includes(d.id)) return others ? `${others} in on this so far` : 'For sharing';
            const forks = forksOn(table, party, me.guestId, d.id);
            return forks > 1 ? `Split ${forks} ways so far` : v('alone');
          },
          under: (d) => extras().picks.includes(d.id) && plateChoice(table, party, me.guestId, d, (plate) => { change((_t, _x, y) => setPlate(y, me.guestId, d.id, plate)); draw(); }),
          onPick: (dish) => {
            lastTap = dish;
            change((t, _x, y) => pickDish(t, y, me.guestId, dish));
            draw();
            lastTap = null;
          },
        }),
        h('div', { class: 'step-bar menu-bar' },
          h('div', { class: 'menu-bar-top' },
            n > 0 && h('p', { class: 'only-host' }, drawMark('lock', true), h('span', {}, v('onlyHost'))),
            h('button', { type: 'button', class: 'btn-link', 'data-key': 'prices', 'aria-pressed': showPrices, onclick: () => { showPrices = !showPrices; draw(); } }, showPrices ? 'Hide prices' : 'Show prices')),
          split && showPrices && n > 0 && h('p', { class: 'about' }, 'About ', h('strong', {}, formatMoney(guess().totalCents)), ' with tax and tip'),
          n ? h('div', { class: 'menu-go' }, choose(v('pass'), 'btn-primary', true), choose(v('keep'), 'btn-ghost', false)) : choose(v('skipMenu'), 'btn-ghost btn-block', false)));
    },

    // The rest is optional, and only opens from the party's page.
    chip() {
      const later = () => { change((_t, x) => { x.chip = 'later'; x.chipCents = 0; }); go('done'); };
      return isBigTable(table)
        ? card(v('chip'), h('p', {}, v('chipWhy', { seats: p.capacity })),
          pair(yes(v('chipNow'), () => go('pay')), no(v('chipLater'), later)), h('p', { class: 'hint center' }, v('chipFine')))
        : card(v('chipAsk'), h('p', { class: 'muted' }, v('chipFine')), pair(no(v('chipNow'), () => go('pay')), no(v('chipLater'), later)));
    },

    pay() {
      const x = extras();
      const e = guess();
      const suggested = x.chipCents || e.foodCents;
      const status = h('p', { class: 'hint', role: 'status' });
      const amount = h('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '50.00', value: suggested ? (suggested / 100).toFixed(2) : '' });
      const cents = () => {
        const c = parseMoney(amount.value);
        if (c && c <= 999_999) return c;
        status.textContent = 'How much? It should look like 50.00.';
        amount.focus();
        return 0;
      };
      const extra = h('input', { type: 'checkbox', checked: e.foodCents > 0 && suggested === e.totalCents, onchange: () => { amount.value = ((extra.checked ? e.totalCents : e.foodCents) / 100).toFixed(2); } });
      const ways = [...payLinks(table.handles, 100, '').map((w) => w.label), ...(table.handles.zelle ? ['Zelle'] : [])];
      return card(v('pay'),
        h('label', { class: 'field' }, h('span', {}, 'How much?'), amount, e.foodCents > 0 && h('small', {}, 'That covers your picks. Any amount helps.')),
        e.totalCents > e.foodCents && h('label', { class: 'radio' }, extra, `${v('payTax')} +${formatMoney(e.totalCents - e.foodCents)}`),
        e.totalCents > e.foodCents && h('p', { class: 'hint' }, v('payFine')),
        ways.length
          ? h('div', { class: 'stack' }, ways.map((w) => h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => { const c = cents(); if (c) status.textContent = `Preview: this would open ${w} with ${formatMoney(c)} for ${host}.`; } }, `Pay with ${w}`)))
          : h('p', { class: 'muted' }, `${host} hasn't said how they like to be paid yet.`),
        status,
        pair(no('I sent it', () => { const c = cents(); if (!c) return; change((t, y) => { y.chip = 'sent'; y.chipCents = c; const g = t.guests.find((z) => z.id === me.guestId); if (g) g.early = 0; }); go('done'); }),
          h('button', { type: 'button', class: 'btn-link', onclick: () => { change((_t, y) => { y.chip = 'later'; y.chipCents = 0; }); go('done'); } }, v('chipLater'))),
        h('p', { class: 'hint' }, `It goes straight to ${host}, and comes off your share when the bill is in. Kabu never holds your money.`));
    },

    // Someone may want to treat the host. A secret from the host until the bill, and from everyone else for good.
    treat() {
      const [left, mine, tab] = [treatLeft(table, party, me.guestId), treatOf(party, me.guestId), hostTab(table, party)];
      if (!left) return screens.beaten();
      return card(v('treat'),
        h('p', {}, v('treatMore', { tab: formatMoney(tab) })),
        mine > 0 ? h('p', { class: 'sticker' }, v('treatDown', { mine: formatMoney(mine) })) : left < tab && h('p', { class: 'sticker' }, v('treatLeft', { left: formatMoney(left) })),
        pair(yes(v(left < tab ? 'treatRest' : 'treatAll'), () => give(left)), no(v('treatPart'), () => go('piece'))),
        h('button', { type: 'button', class: 'btn-link self-center', onclick: () => { if (mine) give(0); else go('done'); } }, mine ? 'Take back my promise' : v('treatNo')),
        h('p', { class: 'hint' }, `First come, first served. ${host} won't know until the bill comes, and nobody else finds out it's you. You'll never pay more than you say here, and you settle it after the meal.`));
    },

    piece() {
      const left = treatLeft(table, party, me.guestId);
      if (!left) return screens.beaten();
      const status = h('p', { class: 'hint', role: 'alert' });
      const text = (c) => (c / 100).toFixed(2);
      const amount = h('input', { name: 'piece', inputmode: 'decimal', autocomplete: 'off', value: text(treatOf(party, me.guestId) || Math.ceil(left / 2)) });
      const size = (label, c) => h('button', { type: 'button', class: 'chip-btn', onclick: () => { amount.value = text(c); status.textContent = ''; } }, `${label}, ${formatMoney(c)}`);
      return h('form', {
        class: 'card stack step-card',
        onsubmit: (ev) => {
          ev.preventDefault();
          const c = parseMoney(amount.value);
          if (!c || c > left) {
            status.textContent = c ? v('pieceOver', { left: formatMoney(left) }) : 'How much? It should look like 20.00.';
            return amount.focus();
          }
          give(c);
        },
      }, h('h2', { tabindex: '-1' }, v('piece')), h('div', { class: 'wiz-chips' }, size('Half', Math.ceil(left / 2)), size('A quarter', Math.ceil(left / 4))),
      h('label', { class: 'field' }, h('span', {}, 'Or name it'), amount), status, pair(h('button', { class: 'btn btn-primary btn-lg' }, v('pieceGo')), no('Go back', () => go('treat'))));
    },

    // First come, first served, and this time someone else came first.
    beaten() {
      const got = treatOf(party, me.guestId);
      return card(v(got ? 'slice' : 'beaten'), h('p', { class: 'muted' }, v(got ? 'sliceMore' : 'beatenMore', { mine: formatMoney(got) })), yes(v('sealed'), () => go('done')));
    },

    // The very last thing before the show.
    words() {
      const w = wordsField(p.occasion, party.tone, v, v('wordsField'), party.notes.find((x) => x.guestId === me.guestId)?.text ?? '');
      return h('form', {
        class: 'card stack step-card',
        onsubmit: (ev) => {
          ev.preventDefault();
          if (ev.submitter?.value !== 'skip') change((_t, _x, y) => say(y, me.guestId, w.input.value, Date.now()));
          go('done');
        },
      }, dots(), h('h2', { tabindex: '-1' }, v('words')), h('div', { class: 'stack words-box' }, w.field, w.moods,
        h('p', { class: 'hint' }, v(masked(party, me.guestId) ? 'secretly' : 'everyone'))),
      pair(h('button', { class: 'btn btn-primary btn-lg' }, v('wordsGo')), h('button', { class: 'btn btn-ghost btn-lg', value: 'skip' }, v('wordsSkip'))));
    },

    finale() {
      const it = load(id);
      const w = it && wrapUp(it.table, it.party, me.guestId);
      if (!w) return card(v('lost'), h('p', { class: 'muted' }, "Your seat isn't saved yet. One more try?"), yes('Try again', () => go('ask')));
      const rows = [
        ['seatQ', 'seatA'],
        w.picks > 0 && (w.shared ? ['orderQ', 'orderA'] : ['picksQ', 'picksA']),
        profile() && ['profileQ', 'profileA'],
      ].filter(Boolean);
      const n = sleepsUntil(p.startsAtLocal, today());
      const when = n > 1 ? v('sleeps', { n }) : n === 1 ? v('sleep') : n === 0 ? v('tonight') : '';
      const come = v({ night_out: 'thirsty', other: 'asYouAre' }[p.occasion] ?? 'hungry');
      return h('div', { class: 'stack' }, h('section', { class: 'card stack step-card recap-card' },
        h('h2', { tabindex: '-1' }, v('set')),
        h('ul', { class: 'recap-rows' }, rows.map(([q, a]) => h('li', {}, h('span', { class: 'tick' }, drawMark('tick')), h('span', {}, h('strong', {}, v(q)), ` ${v(a)}`)))),
        h('p', { class: 'recap-line' }, `${when} ${come}`.trim()),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: () => go('done') }, v('plan')), calendarButton(p))), whenever());
    },

    done() {
      const x = extras();
      const names = party.menu.filter((d) => x.picks.includes(d.id)).map((d) => d.name);
      return h('div', { class: 'stack' }, card(v('seeYou'), h('ul', { class: 'list' },
        row('Your seat', 'Saved', 'Change', 'ask'),
        party.menu.length > 0 && row('Your picks', names.length ? `${names.join(', ')}${x.shared ? '' : ' (just for you)'}` : 'Not yet', names.length ? 'Change' : 'Peek at the menu', 'menu')),
      profile() && h('div', { class: 'row' }, h('a', { class: 'btn btn-ghost', href: meUrl() }, 'See my profile'))), whenever());
    },
  };

  /** Who they're going with, for guests who said yes. It outlives redraws, so it never stutters. */
  function drawSky(landing) {
    const show = landing && wrapUp(table, party, me.guestId) !== null;
    sky.hidden = !show;
    if (!show) return;
    sky.classList.toggle('is-finale', me.stage === 'finale');
    const who = `${me.guestId} ${party.tone}`;
    if (mySky?.who !== who) {
      mySky = { who, ...tableSky({ plan: p, tone: party.tone, v, meId: me.guestId, hold: curtain, onSay: (from, text) => { change((_t, _x, y) => say(y, from, text, Date.now())); mySky.update(table, party); } }) };
      sky.replaceChildren(mySky.el);
    }
    mySky.update(table, party);
  }

  /** The details, always on top. Once they're in, with what they came back for. */
  function drawHead(landing) {
    const now = `${landing} ${party.tone}`;
    if (head.dataset.now === now) return;
    head.dataset.now = now;
    head.replaceChildren(cover(p, v(landing ? 'in' : 'invited'), formatWhen(p.startsAtLocal), whereLine(p), [h('p', { class: 'sticker' }),
      landing && h('div', { class: 'row cover-acts' }, calendarButton(p), party.menu.length > 0 && h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => go('menu') }, v('seeMenu')))]));
  }

  function draw() {
    const key = stage.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const people = seated(table);
    const here = faces(table, party, me?.guestId ?? '');
    const secret = here.filter((x) => x.hidden).length;
    const at = me && screens[me.stage] ? me.stage : 'ask';
    const landing = LANDING.includes(at);
    drawHead(landing);
    drawSky(landing);
    head.querySelector('.sticker').textContent = `${people.length} of ${p.capacity} seats taken`;
    stage.replaceChildren(screens[at]());
    foot.replaceChildren(
      h('section', { class: 'stack' }, h('h2', {}, "Who's coming"), h('ul', { class: 'names' }, here.filter((x) => !x.hidden).map((x, i) => h('li', { class: 'name-chip' }, x.name, i === 0 && [' ', h('small', {}, 'host')])),
        secret > 0 && h('li', { class: 'name-chip' }, `${secret} mystery ${secret === 1 ? 'guest' : 'guests'}`))),
      h('p', { class: 'center made-with' }, h('a', { href: planUrl() }, 'Hosted on Try Kabu · Plan your own')),
      h('p', { class: 'center hint preview-links' }, 'Preview: ', h('button', { type: 'button', class: 'btn-link', onclick: () => { signOutGuest(); location.reload(); } }, 'Answer as someone else'), h('a', { href: hostUrl(id) }, "See the host's side")));
    if (key) stage.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    else if (moved) {
      stage.querySelector('h2')?.focus({ preventScroll: true });
      (curtain && !sky.hidden ? sky : stage).scrollIntoView({ block: 'start', behavior: curtain ? 'auto' : calmly() });
    }
    moved = false;
  }

  useTheme(p);
  document.title = `${p.title} · Try Kabu`;
  if (me) {
    const coming = wrapUp(table, party, me.guestId) !== null;
    if (coming && (me.stage === 'finale' || !screens[me.stage] || Date.now() - (me.at ?? 0) > AWAY)) me = { ...me, stage: 'done' };
  }
  view.replaceChildren(head, sky, stage, foot);
  draw();
  window.addEventListener('storage', () => {
    const fresh = load(id);
    if (!fresh) return;
    ({ table, party } = fresh);
    // Never pull a form out from under someone.
    const typing = stage.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement;
    if (!typing && !stage.querySelector('[name=name], [name=words], [name=piece]')?.value) draw();
    else mySky?.update(table, party);
  });
}

window.addEventListener('hashchange', () => location.reload());
if (load(id)) start();
// A real invite on someone else's phone: the plan is in the link, and their answer goes back as one.
else if (id && decodeInvite(location.hash.slice(1))) import('../static/invite.js');
else missing();
