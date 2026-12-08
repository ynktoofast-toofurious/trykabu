// Concept preview: a word to the table. Guests leave one when they say yes, and can change it any time after.
import { ago, MAX_NOTE, tableNotes } from '../core/party.js';
import { HOST_ID } from '../core/share.js';
import { moods as moodsFor } from '../core/voice.js';
import { h } from '../static/dom.js';
import { galaxy } from './galaxy.js';

/** One line, or a mood to tap. `v` is the party's voice. */
export function wordsField(occasion, tone, v, label, value = '') {
  const input = h('input', { name: 'words', maxlength: String(MAX_NOTE), autocomplete: 'off', placeholder: v('wordsHint'), value });
  const chips = moodsFor(tone, occasion).map((m) => h('button', { type: 'button', class: 'chip-btn mood', 'aria-pressed': false, onclick: () => { input.value = input.value === m ? '' : m; mark(); } }, m));
  const mark = () => chips.forEach((c) => c.setAttribute('aria-pressed', String(c.textContent === input.value)));
  input.addEventListener('input', mark);
  mark();
  return { input, mark, field: h('label', { class: 'field' }, h('span', {}, label), input), moods: h('div', { class: 'wiz-chips', role: 'group', 'aria-label': 'Or pick a mood' }, chips) };
}

/** The galaxy, a box to say something, and everything said so far. `onSay(id, text)` saves it; empty text takes it back. */
export function tableSky({ plan, tone, v, meId, hold = false, onSay, onMystery = null }) {
  const view = galaxy({ plan, meId, title: v('galaxy'), hold });
  // The host's one click: everyone's a mystery, or everyone's revealed.
  const mystery = onMystery && h('button', { type: 'button', class: 'sky-pause sky-mystery', onclick: () => onMystery() });
  if (mystery) view.el.append(mystery);
  const status = h('p', { class: 'hint', role: 'status' });
  const all = h('details', { class: 'sky-all' });
  const { input, mark, field, moods } = wordsField(plan.occasion, tone, v, v('sayField'));
  const form = h('form', {
    class: 'stack say',
    onsubmit: (ev) => {
      ev.preventDefault();
      const text = input.value.trim();
      if (!text) return input.focus();
      onSay(meId, text);
      input.value = '';
      mark();
      status.textContent = v('said');
      view.el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
  }, h('div', { class: 'add-line' }, field, h('button', { class: 'btn btn-primary' }, v('sayGo'))), moods, status);
  const el = h('section', { class: 'stack sky', 'aria-labelledby': 'sky-title' }, view.el, form, all);

  function update(table, party) {
    view.update(table, party);
    if (mystery) mystery.textContent = party.mystery || party.flips.length ? 'Reveal everyone' : 'Hide the names';
    const notes = tableNotes(table, party, meId);
    const inside = all.contains(document.activeElement);
    all.hidden = !notes.length;
    all.replaceChildren(h('summary', {}, notes.length === 1 ? 'One thing said so far' : `All ${notes.length} things said so far`), h('ul', { class: 'list' }, notes.map((n) => h('li', { class: 'item-row' },
      h('div', { class: 'item-main' }, h('span', { class: 'item-name' }, n.text), h('span', { class: 'item-sub' }, `${n.guestId === meId ? 'You' : n.name}, ${ago(n.at, Date.now())}`)),
      (n.guestId === meId || meId === HOST_ID) && h('button', { type: 'button', class: 'btn-link', 'aria-label': n.guestId === meId ? 'Take back what you said' : `Remove what ${n.name} said`, onclick: () => { onSay(n.guestId, ''); status.textContent = ''; } }, n.guestId === meId ? 'Take it back' : 'Remove')))));
    if (inside) all.querySelector('summary').focus({ preventScroll: true });
  }
  return { el, update, arrive: view.arrive };
}
