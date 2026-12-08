// Concept preview: a guest's profile. It appears by itself when they confirm a seat with a cell number or an email.
import { seated } from '../core/share.js';
import { formatWhen } from '../core/text.js';
import { h } from '../static/dom.js';
import { guestUrl, myParties, planFrom, profile, saveProfile, signOutGuest, today } from './cloud.js';
import { contactForm } from './contact.js';
import { discover } from './discover.js';
import { initials } from './marks.js';
import { PAST, VENUES } from './samples.js';

const view = document.querySelector('[data-view]');
const who = profile();
const card = (title, ...kids) => h('section', { class: 'card stack' }, h('h2', {}, title), ...kids);
const row = (title, sub, label, href, aria) => h('li', { class: 'item-row' },
  h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, title), h('span', { class: 'item-sub' }, sub)), h('a', { class: 'btn btn-sm btn-ghost', href, 'aria-label': aria }, label));

function signedOut() {
  view.replaceChildren(
    h('section', { class: 'card stack signin' }, h('h1', { class: 'display' }, 'All your parties, one place'), contactForm({
      button: () => 'Find my parties',
      lead: () => 'Use the one you confirmed your seat with.',
      fine: () => 'Mock-up: nothing is sent, and it isn\'t saved.',
      onDone: (label) => { saveProfile({ name: '', label }); location.reload(); },
    })),
    discover());
}

function show() {
  const going = myParties().filter((x) => x.rsvp === 'yes');
  const ahead = going.filter((x) => x.table.plan.startsAtLocal.slice(0, 10) >= today()).sort((a, b) => (a.table.plan.startsAtLocal < b.table.plan.startsAtLocal ? -1 : 1));
  const before = going.filter((x) => x.table.plan.startsAtLocal.slice(0, 10) < today());
  view.replaceChildren(
    h('section', { class: 'me-head' },
      h('span', { class: 'badge badge-lg', 'aria-hidden': 'true' }, initials(who.name || 'You')),
      h('div', { class: 'item-main' }, h('h1', { class: 'display' }, who.name ? `Hey, ${who.name}` : 'Hey, you'), h('p', { class: 'hint' }, `Confirmed with ${who.label}. `, h('button', { type: 'button', class: 'btn-link', onclick: () => { signOutGuest(); location.reload(); } }, 'Sign out')))),
    card('Coming up', ahead.length
      ? h('ul', { class: 'list' }, ahead.map(({ table: t }) => row(t.plan.title, `${formatWhen(t.plan.startsAtLocal)} · ${t.plan.venueName} · ${seated(t).length} going`, 'Open', guestUrl(t.plan.id), `Open ${t.plan.title}`)))
      : h('p', { class: 'muted' }, 'Nothing on the calendar yet. You could fix that.')),
    card('Been there', h('ul', { class: 'list' },
      before.map(({ table: t }) => row(t.plan.title, `${formatWhen(t.plan.startsAtLocal)} · ${t.plan.venueName}`, 'Open', guestUrl(t.plan.id), `Open ${t.plan.title}`)),
      PAST.map((x) => row(x.title, `${x.when} · ${VENUES[x.venue].name} · Sample`, 'Host it', planFrom(`spot-${x.venue}`), `Host a table at ${VENUES[x.venue].name}`)))),
    discover());
}

if (who) show();
else signedOut();
