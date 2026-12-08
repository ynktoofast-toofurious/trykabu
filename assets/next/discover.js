// Concept preview: places and ideas for someone's own table. Made up for now; "trending" has to be real numbers before launch.
import { h } from '../static/dom.js';
import { planFrom, planUrl } from './cloud.js';
import { initials } from './marks.js';
import { IDEAS, spotsNear, TRENDING, VENUES } from './samples.js';

const spotTiles = (spots) => h('ul', { class: 'tiles' }, spots.map(({ venue, line }) => {
  const v = VENUES[venue];
  return h('li', {}, h('a', { class: 'tile', href: planFrom(`spot-${venue}`) },
    h('span', { class: 'badge', 'aria-hidden': 'true' }, initials(v.name)),
    h('span', { class: 'item-main' }, h('strong', { class: 'tile-name' }, v.name), h('span', { class: 'item-sub' }, `${v.city}, ${v.state}`), h('span', { class: 'item-sub' }, line))));
}));
const ideaTiles = (n) => h('ul', { class: 'tiles' }, IDEAS.slice(0, n).map((x, i) => h('li', {},
  h('a', { class: `tile idea sw-${x.themeId}`, href: planFrom(`idea-${i}`) }, h('span', { class: 'item-main' }, h('strong', { class: 'tile-name' }, x.title), h('span', {}, x.line))))));
const madeUp = () => h('p', { class: 'hint' }, 'Preview: these spots are made up.');

export function discover({ spots = 4, ideas = 4, title = 'Your turn to host?' } = {}) {
  return h('section', { class: 'stack discover' },
    h('h2', {}, title), h('p', { class: 'muted' }, "Tap one and we'll start the plan for you."),
    h('h3', {}, 'Trending spots'), spotTiles(TRENDING.slice(0, spots)), h('h3', {}, 'Party ideas'), ideaTiles(ideas), madeUp());
}

const closeX = (onclick) => h('button', { type: 'button', class: 'btn-link sheet-x', 'aria-label': 'Close', onclick }, '✕');

/** Spots and moods in one simple list. ✕, the button, Escape or a tap anywhere outside closes it. */
function spotsSheet(plan, near, v, onClose) {
  const row = (href, badge, name, line) => h('li', {}, h('a', { class: 'spot', href }, badge, h('span', { class: 'item-main' }, h('strong', {}, name), h('span', { class: 'item-sub' }, line)), h('span', { class: 'spot-go', 'aria-hidden': 'true' }, '›')));
  const sheet = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-title' });
  const close = () => sheet.close();
  const title = h('h2', { id: 'sheet-title', tabindex: '-1' }, near.length ? v('sheetNear', { city: plan.venueCity }) : v('sheetFar'));
  sheet.append(h('div', { class: 'sheet-box' },
    h('div', { class: 'sheet-top' }, title, closeX(close)),
    h('div', { class: 'sheet-mid stack' },
      near.length > 0 && h('ul', { class: 'spots' }, near.map(({ venue, line }) => row(planFrom(`spot-${venue}`), h('span', { class: 'badge', 'aria-hidden': 'true' }, initials(VENUES[venue].name)), VENUES[venue].name, line))),
      near.length > 0 && h('h3', {}, v('sheetMood')),
      h('ul', { class: 'mood-links' }, IDEAS.map((x, i) => h('li', {}, h('a', { class: 'chip-btn', href: planFrom(`idea-${i}`) }, x.title)))),
      near.length > 0 && madeUp()),
    h('div', { class: 'sheet-end' }, h('button', { type: 'button', class: 'btn btn-ghost', onclick: close }, v('sheetNo')), h('a', { class: 'btn btn-primary', href: planUrl() }, 'Plan my own'))));
  // The box fills the sheet, so a click on the sheet itself landed outside it.
  sheet.addEventListener('click', (ev) => { if (ev.target === sheet) close(); });
  sheet.addEventListener('close', () => { sheet.remove(); onClose(true); });
  document.body.append(sheet);
  sheet.showModal();
  title.focus();
}

/**
 * The little nudge after a guest is done. It slides up, never grabs the keyboard, and goes away for good when told to.
 * "Around you" is the party's own city: nobody is asked for their location.
 */
export function nudge(plan, v, onClose) {
  const near = spotsNear(plan);
  const live = h('div', { 'aria-live': 'polite' });
  const toast = h('aside', { class: 'toast stack', 'aria-label': 'What next?' });
  const onKey = (ev) => { if (ev.key === 'Escape') dismiss(); };
  const outside = (ev) => { if (!toast.contains(ev.target)) dismiss(); };
  function drop() {
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('click', outside);
    live.remove();
  }
  function dismiss() {
    const inside = toast.contains(document.activeElement);
    drop();
    onClose(inside);
  }
  toast.append(closeX(dismiss), h('p', { class: 'toast-title' }, v('nudge')),
    h('p', { class: 'muted' }, near.length ? v('nudgeNear', { city: plan.venueCity }) : v('nudgeFar')),
    h('div', { class: 'pair' }, h('button', { type: 'button', class: 'btn btn-primary', onclick: () => { drop(); spotsSheet(plan, near, v, onClose); } }, v('nudgeYes')), h('button', { type: 'button', class: 'btn btn-ghost', onclick: dismiss }, v('nudgeNo'))));
  document.addEventListener('keydown', onKey);
  document.addEventListener('click', outside);
  document.body.append(live);
  // Filled a moment later, so screen readers notice it.
  setTimeout(() => live.append(toast), 60);
}
