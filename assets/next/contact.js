// Concept preview: ask for a cell number, or an email instead. A mock-up: nothing is sent, and only a masked label is passed on.
import { cleanEmail, cleanPhone, maskEmail, maskPhone } from '../core/party.js';
import { h } from '../static/dom.js';

/** `button`, `lead` and `fine` each get 'phone' or 'email' and return the words. `onDone(label, by)`. `skip` is a way out, right under the button. */
export function contactForm({ button, lead, fine, onDone, skip = null }, start = 'phone') {
  const box = h('div', { class: 'stack contact' });
  function draw(by, focus) {
    const phone = by === 'phone';
    const error = h('p', { class: 'hint', role: 'alert' });
    const input = phone
      ? h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: '(312) 555-0142', 'aria-label': 'Cell number' })
      : h('input', { type: 'email', inputmode: 'email', autocomplete: 'off', placeholder: 'you@example.com', 'aria-label': 'Email' });
    box.replaceChildren(
      h('p', { class: 'muted' }, lead(by)),
      h('form', {
        class: 'stack', novalidate: true,
        onsubmit: (ev) => {
          ev.preventDefault();
          const ok = phone ? cleanPhone(input.value) : cleanEmail(input.value);
          if (ok) return onDone(phone ? maskPhone(ok) : maskEmail(ok), by);
          error.textContent = phone ? 'That should be a 10-digit US number. A made-up one like (312) 555-0142 works here.' : 'That should look like you@example.com.';
          input.focus();
        },
      },
      h('div', { class: phone ? 'phone-row' : '' }, phone && h('span', { class: 'phone-code', 'aria-hidden': 'true' }, '+1'), input), error,
      h('button', { class: 'btn btn-primary btn-lg btn-block' }, button(by)), skip,
      h('button', { type: 'button', class: 'btn-link', onclick: () => draw(phone ? 'email' : 'phone', true) }, phone ? 'Use email instead' : 'Use my cell number instead')),
      h('p', { class: 'hint' }, fine(by)));
    if (focus) input.focus();
  }
  draw(start, false);
  return box;
}
