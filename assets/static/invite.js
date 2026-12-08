// GitHub Pages edition: the guest's invite. The plan is in the link, after the "#".
import { calendarFile, decodeInvite, encodeReply, replyMessage, whereLine } from '../core/share.js';
import { formatWhen } from '../core/text.js';
import { copy, cover, h, newId, root, send, tableUrl, useTheme } from './dom.js';
import { loadAnswer, loadTable, saveAnswer } from './store.js';

const view = document.querySelector('[data-view]');

function broken() {
  view.replaceChildren(h('section', { class: 'card stack' },
    h('h1', { class: 'display' }, 'This invite is missing a piece.'),
    h('p', { class: 'muted' }, 'The link may have been cut off on the way. Ask your host to send it again, then open the whole link.'),
    h('p', {}, h('a', { class: 'btn btn-primary', href: root.pathname }, 'Go to Try Kabu'))));
}

function calendarButton(plan) {
  return h('button', {
    type: 'button', class: 'btn btn-ghost',
    onclick: () => {
      const url = URL.createObjectURL(new Blob([calendarFile(plan, Date.now())], { type: 'text/calendar' }));
      const a = h('a', { href: url, download: 'invite.ics' });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    },
  }, 'Add to calendar');
}

function show(plan) {
  let answer = loadAnswer(plan.id);
  let editing = !answer;
  const body = h('div', { class: 'stack' });
  const focusTop = () => body.querySelector('h2')?.focus();

  const reply = (name, rsvp) => {
    answer = { guestId: answer?.guestId ?? newId('g-'), name, rsvp };
    saveAnswer(plan.id, answer);
    editing = false;
    render();
    focusTop();
  };

  function askCard() {
    const input = h('input', { name: 'name', required: true, maxlength: '40', autocomplete: 'given-name', placeholder: 'First name is fine', value: answer?.name ?? '' });
    return h('form', {
      class: 'card stack',
      onsubmit: (ev) => {
        ev.preventDefault();
        const name = input.value.trim();
        if (name) reply(name, ev.submitter?.value === 'no' ? 'no' : 'yes');
        else input.focus();
      },
    },
    h('h2', { tabindex: '-1' }, 'Are you in?'),
    h('label', { class: 'field' }, h('span', {}, 'Your name'), input),
    h('div', { class: 'grid-2' },
      h('button', { class: 'btn btn-primary btn-lg', value: 'yes' }, "I'm in"),
      h('button', { class: 'btn btn-ghost btn-lg', value: 'no' }, "Can't make it")));
  }

  function sendCard() {
    const r = { planId: plan.id, ...answer };
    const text = replyMessage(plan, r, tableUrl(encodeReply(r)));
    const status = h('p', { class: 'hint', role: 'status' });
    return h('section', { class: 'card stack' },
      h('h2', { tabindex: '-1' }, `One more tap: tell ${plan.hostName}`),
      h('p', {}, `${plan.hostName} won't know until you send this. Text it to them, or drop it in the group chat.`),
      h('p', { class: 'msg' }, text),
      h('button', { type: 'button', class: 'btn btn-primary btn-lg btn-block', onclick: () => send(text, status) }, 'Send my answer'),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => copy(text, status) }, 'Copy it'),
        h('button', { type: 'button', class: 'btn-link', onclick: () => { editing = true; render(); focusTop(); } }, 'Change my answer')),
      status);
  }

  function render() {
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(whereLine(plan))}`;
    body.replaceChildren(...[
      loadTable(plan.id) && h('div', { class: 'notice notice-info' }, "You're hosting this one, and this is what your guests see. ", h('a', { href: tableUrl(`t${plan.id}`) }, 'Back to your table')),
      editing ? askCard() : sendCard(),
      h('section', { class: 'card stack' },
        h('h2', {}, 'Save the date'),
        h('div', { class: 'row' }, calendarButton(plan), h('a', { class: 'btn btn-ghost', href: map, target: '_blank', rel: 'noopener noreferrer' }, 'Open the map'))),
      plan.billing === 'split' && h('p', { class: 'hint' }, `Afterwards, ${plan.hostName} sends you your exact share with tax and tip. You pay them in your own app.`),
      h('p', { class: 'center made-with' }, h('a', { href: new URL('new/', root).pathname }, 'Hosted on Try Kabu · Plan your own')),
    ].filter(Boolean));
  }

  useTheme(plan);
  document.title = `${plan.title} · Try Kabu`;
  view.replaceChildren(cover(plan, "You're invited", formatWhen(plan.startsAtLocal), whereLine(plan), h('p', { class: 'sticker' }, `Table for ${plan.capacity}`)), body);
  render();
}

function start() {
  const plan = decodeInvite(location.hash.slice(1));
  if (plan) show(plan);
  else broken();
}
window.addEventListener('hashchange', start);
start();
