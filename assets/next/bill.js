// Concept preview: the way back from the bill to the host's table. And, on the day, the surprise: friends who got the host's tab.
import { markFor, revealTreats } from '../core/party.js';
import { formatMoney, sum } from '../core/money.js';
import { voice } from '../core/voice.js';
import { h } from '../static/dom.js';
import { hostUrl, load, save, today } from './cloud.js';
import { burst } from './magic.js';

function surprise(plan, gifts, mark, tone) {
  const v = voice(tone, { host: plan.hostName });
  const names = gifts.map((g) => g.name);
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const pop = h('span', { class: 'surprise-pop', 'aria-hidden': 'true' });
  const title = h('h2', { tabindex: '-1' }, v('wallet'));
  const box = h('dialog', { class: 'sheet surprise' }, pop, h('div', { class: 'stack surprise-box' }, title,
    h('p', {}, v(names.length > 1 ? 'walletMany' : 'walletOne', { who })),
    h('p', { class: 'amount' }, `Up to ${formatMoney(sum(gifts.map((g) => g.cents)))}`),
    h('p', { class: 'hint' }, "It's already worked into the shares below. Nobody else pays a cent more."),
    h('button', { type: 'button', class: 'btn btn-primary btn-lg', onclick: () => box.close() }, v('walletThanks'))));
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
  title.focus();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) burst(pop, mark, tone === 'polished' ? 14 : 34);
}

const back = document.querySelector('[data-back]');
function sync() {
  const id = /^#t([a-z0-9]{6,20})$/.exec(location.hash)?.[1];
  if (location.hash.length < 2) return location.replace(hostUrl());
  back.hidden = !id;
  if (!id) return; // a guest's answer or a private host link: table.js opens those
  back.querySelector('a').href = hostUrl(id);
  // Saved before the bill itself loads, so its shares already count it.
  const it = load(id);
  const gifts = it ? revealTreats(it.table, it.party, today()) : [];
  if (!gifts.length) return;
  save(it);
  surprise(it.table.plan, gifts, markFor(it.table.plan.themeId, it.party.look), it.party.tone);
}
window.addEventListener('hashchange', sync);
sync();
