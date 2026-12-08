// Concept preview: the planner, with venue search, a menu question and "plan another like this".
import '../static/planner.js';
import { newParty, plainLook } from '../core/party.js';
import { tableFromForm } from '../core/share.js';
import { TONES } from '../core/voice.js';
import { h, newId } from '../static/dom.js';
import { hostUrl, load, save, session, signinUrl } from './cloud.js';
import { menuEditor, menuStyle } from './menu.js';
import { IDEAS, searchVenues, VENUES } from './samples.js';

const form = document.querySelector('[data-wizard]');
const input = (name) => form.querySelector(`[name="${name}"]`);
const occasion = () => form.querySelector('input[name="occasion"]:checked')?.value ?? 'dinner';
const again = load(/^#again-([a-z0-9]{6,20})$/.exec(location.hash)?.[1] ?? '');
const spot = VENUES[/^#spot-(\d+)$/.exec(location.hash)?.[1]];
const idea = IDEAS[/^#idea-(\d+)$/.exec(location.hash)?.[1]];
let menu = again ? again.party.menu : [];
let look = again ? again.party.look : plainLook();

// ---------- the venue: search, tap, done ----------

const search = form.querySelector('[data-venue-search]');
const manual = form.querySelector('[data-venue-manual]');
const query = search.querySelector('input');
const results = search.querySelector('[data-venue-results]');
const picked = search.querySelector('[data-venue-picked]');
const typeIt = search.querySelector('[data-venue-type]');
const FIELDS = { venueName: 'name', venueAddress: 'address', venueCity: 'city', venueState: 'state', venueZip: 'zip' };

function pick(v) {
  for (const [field, key] of Object.entries(FIELDS)) {
    input(field).value = v[key];
    input(field).dispatchEvent(new Event('input', { bubbles: true }));
  }
  results.replaceChildren();
  manual.hidden = true;
  typeIt.hidden = true;
  query.closest('label').hidden = true;
  picked.replaceChildren(
    h('div', { class: 'item-main' }, h('strong', { class: 'venue-name' }, v.name), h('span', { class: 'item-sub' }, [v.address, v.city, v.state].filter(Boolean).join(', ')), h('span', { class: 'item-sub' }, 'Address and tax are filled in for you.')),
    h('button', { type: 'button', class: 'btn-link', onclick: () => { unpick(); query.focus(); } }, 'Change'));
  picked.hidden = false;
}
function unpick() {
  for (const field of Object.keys(FIELDS)) input(field).value = '';
  picked.hidden = true;
  typeIt.hidden = false;
  query.closest('label').hidden = false;
  query.value = '';
}

let latest = 0;
query.addEventListener('input', async () => {
  const turn = ++latest;
  const q = query.value.trim();
  if (q.length < 2) { results.replaceChildren(); return; }
  const found = await searchVenues(q);
  if (turn !== latest) return;
  results.replaceChildren(...(found.length
    ? found.map((v) => h('li', {}, h('button', { type: 'button', class: 'venue-hit', onclick: () => { pick(v); document.querySelector('[data-wiz-next]')?.focus(); } }, h('strong', {}, v.name), h('span', { class: 'item-sub' }, `${v.address}, ${v.city}, ${v.state}`))))
    : [h('li', { class: 'hint' }, "No match. This preview only knows a few made-up places: try Osteria or Miami, or type yours in below.")]));
});
query.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  ev.preventDefault();
  ev.stopPropagation();
  (results.querySelector('button') ?? typeIt).click();
});
function typeInstead() {
  manual.hidden = false;
  typeIt.hidden = true;
  results.replaceChildren();
  query.closest('label').hidden = true;
  input('venueName').value ||= query.value.trim();
  input('venueName').focus();
}
typeIt.addEventListener('click', typeInstead);
// "Next" without picking a place: show the fields, so the error has somewhere to point.
document.querySelector('[data-wiz-next]').addEventListener('click', () => {
  if (search.closest('[data-step]').classList.contains('is-active') && picked.hidden && manual.hidden) typeInstead();
}, true);

// ---------- the menu ----------

const menuBox = form.querySelector('[data-menu-box]');
const menuStep = menuBox.closest('[data-step]');
const style = menuStyle(look, (x) => { look = x; });
const showMenuState = () => {
  style.hidden = !menu.length;
  menuStep.dataset.next = menu.length ? 'Next' : 'Skip for now';
  form.dataset.menu = menu.length ? `${menu.length} dishes` : 'Later';
  if (menuStep.classList.contains('is-active')) document.querySelector('[data-wiz-next]').textContent = menuStep.dataset.next;
};
menuBox.append(menuEditor(menu, occasion, (m) => { menu = m; showMenuState(); }), style);
showMenuState();

// ---------- tax and tip: only if you feel like it ----------

const taxAsk = form.querySelector('[data-tax-ask]');
const taxBox = form.querySelector('[data-tax-box]');
const taxOpen = form.querySelector('[data-tax-open]');
taxOpen.addEventListener('click', () => {
  taxBox.hidden = false;
  taxOpen.hidden = true;
  input('tip').focus();
});
form.addEventListener('change', (ev) => {
  if (ev.target.name !== 'billing') return;
  taxAsk.hidden = ev.target.value !== 'split';
  if (!taxAsk.hidden) return;
  // Kabu stays out of the money, so nothing hidden may get in the way of the next question.
  taxBox.hidden = true;
  taxOpen.hidden = false;
  [input('tax').value, input('tip').value] = ['', '20'];
});

// ---------- a head start: one of your tables, a spot or an idea ----------

/** Pick a theme, after app.js has applied the occasion's own suggestion. */
function wear(themeId) {
  window.addEventListener('load', () => {
    const theme = form.querySelector(`input[name="themeId"][value="${CSS.escape(themeId)}"]`);
    if (!theme) return;
    theme.checked = true;
    theme.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

if (again) {
  const p = again.table.plan;
  for (const [name, value] of Object.entries({ title: p.title, hostName: p.hostName, capacity: String(p.capacity), tip: String(again.table.tipRate / 1000) })) input(name).value = value;
  form.querySelector(`input[name="occasion"][value="${p.occasion}"]`).checked = true;
  form.querySelector(`input[name="billing"][value="${p.billing}"]`).checked = true;
  form.querySelector(`input[name="tone"][value="${again.party.tone}"]`).checked = true;
  taxAsk.hidden = p.billing !== 'split';
  pick({ name: p.venueName, address: p.venueAddress, city: p.venueCity, state: p.venueState, zip: '' });
  window.addEventListener('load', () => { input('time').value = p.startsAtLocal.slice(11); });
  wear(p.themeId);
}
if (spot) pick(spot);
if (idea) {
  input('title').value = idea.title;
  form.querySelector(`input[name="occasion"][value="${idea.occasion}"]`).checked = true;
  if (idea.tone) form.querySelector(`input[name="tone"][value="${idea.tone}"]`).checked = true;
  wear(idea.themeId);
}

// ---------- save ----------

globalThis.kabuStatic.create = (data) => {
  // Tax is optional. If we don't know the venue's, it's 0 until the receipt is in.
  const tax = (name) => data.get(name) ?? '';
  const unknown = !tax('tax').trim() && globalThis.kabuStatic.lookupTax({ city: tax('venueCity'), state: tax('venueState'), zip: tax('venueZip') }).rate === null;
  if (unknown) data.set('tax', '0');
  const r = tableFromForm(data, newId(), 'America/Chicago');
  if (!r.value) return r.errors.join(' ');
  const id = r.value.plan.id;
  if (unknown) r.value.taxSource = '';
  if (again) r.value.handles = again.table.handles;
  try {
    save({ table: r.value, party: newParty(id, menu, r.value.plan.billing === 'split', look, TONES.find((x) => x === data.get('tone'))) });
  } catch {
    return "Your browser won't let the preview save here. Leave private browsing and try again.";
  }
  location.assign(session() ? hostUrl(id) : signinUrl(id));
  return '';
};
