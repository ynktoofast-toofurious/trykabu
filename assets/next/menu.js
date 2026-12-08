// Concept preview: the menu. A themed card to look at and pick from, and an editor to add dishes.
import { freshPlate, markFor, MARKS, MAX_DISHES, menuSections, myPlate, parseMenu, plainLook, platesOf } from '../core/party.js';
import { formatMoney, parseMoney } from '../core/money.js';
import { h, newId } from '../static/dom.js';
import { drawMark, initials } from './marks.js';
import { readMenuPhoto } from './samples.js';

/**
 * The menu, dressed in the party's theme. Prices stay out of the way unless asked for.
 * Pass `picks` and `onPick` to make it tappable, `fans(dish)` to show a note under a dish's name, `under(dish)` to add something below it.
 */
export function menuCard(plan, menu, { picks = [], onPick = null, prices = false, fans = null, under = null, look = plainLook(), pop = null } = {}) {
  const mark = markFor(plan.themeId, look);
  const dish = (d) => {
    const on = picks.includes(d.id);
    const note = fans?.(d);
    const text = h('span', { class: 'dish-text' }, h('span', { class: 'dish-name' }, d.name), note && h('span', { class: 'dish-note' }, note));
    const cost = prices && h('span', { class: 'dish-price' }, formatMoney(d.cents).replace('.00', ''));
    return h('li', {}, onPick
      ? h('button', { type: 'button', class: `dish${on && pop === d.id ? ' is-new' : ''}`, 'data-key': `dish-${d.id}`, 'aria-pressed': on, onclick: () => onPick(d.id) }, text, cost, drawMark(mark, on))
      : h('div', { class: 'dish' }, text, cost), under?.(d));
  };
  return h('section', { class: 'menu-card', 'aria-label': 'The menu' },
    h('div', { class: 'cover menu-head' }, look.logo ? h('img', { class: 'menu-logo', src: look.logo, alt: `${plan.venueName} logo` }) : h('span', { class: 'badge badge-lg', 'aria-hidden': 'true' }, initials(plan.venueName)),
      h('p', { class: 'kicker' }, 'The menu'), h('p', { class: 'cover-title' }, look.title || plan.venueName), h('p', { class: 'cover-meta' }, plan.title)),
    h('div', { class: 'menu-body' }, menuSections(menu).map((s) => [s.name && h('h3', { class: 'menu-section' }, s.name), h('ul', { class: 'list' }, s.dishes.map(dish))])));
}

/** Someone's already on this plate: split it with them, or get another? Says how many, never who. Null when there's nothing to choose. */
export function plateChoice(table, party, id, dish, onChoose) {
  const others = dish.kind === 'shared' ? platesOf(table, party, dish.id, id) : [];
  if (!others.length) return null;
  const mine = myPlate(party, id, dish.id);
  const fresh = !others.some((x) => x.plate === mine);
  const chip = (label, on, plate) => h('button', { type: 'button', class: 'chip-btn', 'data-key': `plate-${dish.id}-${plate}`, 'aria-pressed': on, onclick: () => onChoose(plate) }, label);
  return h('div', { class: 'plate-choice', role: 'group', 'aria-label': `${dish.name}: split or not?` },
    others.map((x, i) => chip(`${others.length > 1 ? `Plate ${i + 1}: split` : 'Split'} with ${x.who.length} ${x.who.length === 1 ? 'other' : 'others'}`, x.plate === mine, x.plate)),
    chip('A fresh plate', fresh, fresh ? mine : freshPlate(table, party, dish.id, id)));
}

/** Shrink a picture so it's small enough to keep. Anything that isn't a picture throws. */
async function smallPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * scale)), height: Math.max(1, Math.round(img.naturalHeight * scale)) });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    return png.length < 150_000 ? png : canvas.toDataURL('image/webp', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Make the menu yours: the venue's logo, the name on top, and what lights up when guests tap. */
export function menuStyle(start, onChange) {
  const look = { ...start };
  const status = h('p', { class: 'hint', role: 'status' });
  const picture = h('div', { class: 'logo-now' });
  const marks = h('div', { class: 'wiz-chips', role: 'group', 'aria-label': 'Tap icon' });
  const change = (patch) => {
    Object.assign(look, patch);
    draw();
    onChange({ ...look });
  };
  function draw() {
    const key = marks.contains(document.activeElement) ? document.activeElement.dataset.mark : null;
    picture.replaceChildren(...(look.logo ? [h('img', { class: 'menu-logo', src: look.logo, alt: 'The logo you added' }), h('button', { type: 'button', class: 'btn-link', onclick: () => change({ logo: '' }) }, 'Remove it')] : []));
    marks.replaceChildren(...['auto', ...MARKS].map((m) => h('button', { type: 'button', class: `chip-btn${m === 'auto' ? '' : ' mark-btn'}`, 'data-mark': m, 'aria-pressed': look.mark === m, 'aria-label': m === 'auto' ? null : m, onclick: () => change({ mark: m }) }, m === 'auto' ? 'Match the theme' : drawMark(m, true))));
    if (key) marks.querySelector(`[data-mark="${key}"]`)?.focus({ preventScroll: true });
  }
  const file = h('input', {
    type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'sr-only',
    onchange: async () => {
      if (!file.files[0]) return;
      try {
        status.textContent = '';
        change({ logo: await smallPicture(file.files[0]) });
      } catch {
        status.textContent = "We couldn't open that picture. Try a PNG or JPG.";
      }
      file.value = '';
    },
  });
  const title = h('input', { maxlength: '60', value: look.title, placeholder: "The venue's name", oninput: () => { look.title = title.value.trim(); onChange({ ...look }); } });
  draw();
  return h('details', { class: 'menu-style' }, h('summary', { class: 'btn btn-ghost' }, 'Make it yours'), h('div', {
    class: 'stack pad-top',
    onkeydown: (ev) => {
      if (ev.key !== 'Enter' || !(ev.target instanceof HTMLInputElement)) return;
      ev.stopPropagation();
      if (ev.target !== file) ev.preventDefault();
    },
  },
  h('div', { class: 'row' }, h('label', { class: 'btn btn-ghost file-btn' }, "Add the venue's logo", file), picture), status,
  h('label', { class: 'field' }, h('span', {}, 'Name on the menu'), title),
  h('div', { class: 'field' }, h('span', {}, 'When guests tap a dish'), marks)));
}

/** Add dishes from a photo, a screenshot or pasted text, then check them. `onChange(menu)` runs on every edit. */
export function menuEditor(start, occasion, onChange) {
  let menu = start.map((d) => ({ ...d }));
  const rows = h('ul', { class: 'list' });
  const status = h('p', { class: 'hint', role: 'status' });
  const shots = h('div', { class: 'menu-shots' });
  const changed = () => onChange(menu.filter((d) => d.name.trim() && Number.isInteger(d.cents) && d.cents <= 999_999).map((d) => ({ ...d, name: d.name.trim() })));

  function draw() {
    let section = null;
    rows.replaceChildren(...menu.flatMap((d) => {
      const name = h('input', { value: d.name, maxlength: '80', 'aria-label': 'Dish', oninput: () => { d.name = name.value; changed(); } });
      const price = h('input', {
        value: Number.isInteger(d.cents) ? (d.cents / 100).toFixed(2) : '', inputmode: 'decimal', placeholder: '0.00', 'aria-label': `Price of ${d.name || 'this dish'}`,
        oninput: () => {
          d.cents = parseMoney(price.value);
          if (d.cents === null) price.setAttribute('aria-invalid', 'true');
          else price.removeAttribute('aria-invalid');
          changed();
        },
      });
      const row = h('li', { class: 'dish-edit' }, name, price, h('button', { type: 'button', class: 'btn-link dish-x', 'aria-label': `Remove ${d.name || 'this dish'}`, onclick: () => { menu = menu.filter((x) => x !== d); draw(); changed(); } }, '\u2715'));
      const head = d.section !== section && d.section ? h('li', { class: 'kicker dish-edit-head' }, d.section) : null;
      section = d.section;
      return [head, row].filter(Boolean);
    }));
    addOne.hidden = !menu.length;
  }
  const add = (dishes, message) => {
    const have = new Set(menu.map((d) => d.name.toLowerCase()));
    menu = [...menu, ...dishes.filter((d) => !have.has(d.name.toLowerCase()))].slice(0, MAX_DISHES);
    status.textContent = message;
    draw();
    changed();
  };
  const addOne = h('button', {
    type: 'button', class: 'btn btn-ghost btn-sm',
    onclick: () => {
      menu.push({ id: newId('d-'), name: '', cents: null, kind: 'plate', section: menu.at(-1)?.section ?? '' });
      draw();
      rows.lastElementChild?.querySelector('input')?.focus();
    },
  }, 'Add a dish');

  const file = h('input', {
    type: 'file', accept: 'image/*', multiple: true, class: 'sr-only',
    onchange: async () => {
      const files = [...file.files];
      if (!files.length) return;
      const urls = files.slice(0, 4).map((f) => URL.createObjectURL(f));
      shots.replaceChildren(...urls.map((src) => h('img', { src, alt: 'Your menu photo' })));
      box.setAttribute('aria-busy', 'true');
      status.textContent = 'Reading your menu…';
      const dishes = await readMenuPhoto(files, occasion());
      urls.forEach((u) => URL.revokeObjectURL(u));
      shots.replaceChildren();
      box.removeAttribute('aria-busy');
      file.value = '';
      add(dishes, 'Preview: these are sample dishes, because photo reading isn\'t connected yet. Check the names and prices.');
    },
  });
  const text = h('textarea', { placeholder: 'Starters\nBurrata 19\nMains\nSteak frites 42', 'aria-label': 'Menu text' });
  const paste = h('details', {}, h('summary', { class: 'btn btn-ghost' }, 'Paste the text'), h('div', { class: 'stack pad-top' }, text,
    h('button', {
      type: 'button', class: 'btn btn-ghost',
      onclick: () => {
        const dishes = parseMenu(text.value).map((d) => ({ id: newId('d-'), ...d }));
        if (!dishes.length) { status.textContent = "We couldn't find any dishes with prices."; return; }
        text.value = '';
        paste.open = false;
        add(dishes, 'Added. Check the names and prices.');
      },
    }, 'Add these')));

  const box = h('div', { class: 'stack menu-editor', onkeydown: (ev) => {
    // Inside the planner, Enter moves to the next question. Not from here.
    if (ev.key === 'Enter' && ev.target instanceof HTMLInputElement) {
      ev.stopPropagation();
      if (ev.target !== file) ev.preventDefault();
    }
  } },
  h('div', { class: 'row' }, h('label', { class: 'btn btn-primary file-btn' }, 'Photo or screenshot', file), paste), shots, status, rows, addOne);
  draw();
  return box;
}
