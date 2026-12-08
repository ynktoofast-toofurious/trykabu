// Concept preview: the host's sign-in mock-up. Nothing is sent, any six digits work, and the number or email is never saved.
import { h, useTheme } from '../static/dom.js';
import { hostUrl, load, session, signIn } from './cloud.js';
import { contactForm } from './contact.js';

const view = document.querySelector('[data-view]');
const id = /^#([a-z0-9]{6,20})$/.exec(location.hash)?.[1] ?? '';
const mine = load(id);
if (mine) useTheme(mine.table.plan);

const done = () => location.replace(hostUrl(id));
const show = (title, ...kids) => {
  view.replaceChildren(h('section', { class: 'card stack signin' }, h('h1', { class: 'display' }, title), ...kids));
  view.querySelector('input')?.focus();
};

function ask(by = 'phone') {
  show(mine ? 'Where should we save your table?' : 'Welcome back', contactForm({
    button: (x) => (x === 'phone' ? 'Text me a code' : 'Email me a code'),
    lead: (x) => (x === 'phone' ? "We'll text you a code. No password, ever." : "We'll email you a code. No password, ever."),
    fine: (x) => `Mock-up: nothing is sent or saved, so a made-up ${x === 'phone' ? 'number like (312) 555-0142' : 'email'} works.`,
    onDone: code,
  }, by));
}

function code(label, by) {
  const status = h('p', { class: 'hint', role: 'status' });
  const input = h('input', {
    class: 'code-input', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', placeholder: '······', 'aria-label': 'Six-digit code',
    oninput: () => {
      input.value = input.value.replace(/\D/g, '');
      if (input.value.length < 6) return;
      signIn(label);
      done();
    },
  });
  show('Enter your code',
    h('p', { class: 'muted' }, `${by === 'phone' ? 'Texted' : 'Emailed'} to ${label}.`),
    h('p', { class: 'notice notice-info' }, 'Mock-up: nothing was sent. Type any six digits.'),
    input, status,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn-link', onclick: () => { status.textContent = 'Mock-up: a new code would be on its way.'; } }, 'Send a new code'),
      h('button', { type: 'button', class: 'btn-link', onclick: () => ask(by) }, by === 'phone' ? 'Change number' : 'Change email')));
}

if (session()) done();
else ask();
