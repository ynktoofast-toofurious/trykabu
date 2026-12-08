// GitHub Pages edition: small shared helpers. Same rules as app.js: no innerHTML, no third-party code.
// These files run from /assets/static/; scripts/export-static.ts publishes src/core next door as /assets/core/*.js.
import { calendarFile } from '../core/share.js';
import { resolveTheme, themeCss } from '../core/themes.js';

export const root = new URL('../../', import.meta.url);
export const inviteUrl = (code) => `${new URL('invite/', root).href}#${code}`;
export const tableUrl = (code) => `${new URL('table/', root).href}#${code}`;

/** h('button', { class: 'btn', onclick: fn, 'aria-pressed': true }, 'Text', child, [more]) */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    const aria = k.startsWith('aria-');
    if (v === null || v === undefined || (v === false && !aria)) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'selected', 'disabled'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true && !aria ? '' : String(v));
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
  return el;
}

const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => (b % 36).toString(36)).join('');
export const newId = (prefix = '') => prefix + rand(10);

// A host's own colors are built in the browser, as a stylesheet object (the page allows no inline styles).
let customSheet = null;
export function previewTheme(custom) {
  if (!('adoptedStyleSheets' in document)) return;
  customSheet ??= new CSSStyleSheet();
  if (!document.adoptedStyleSheets.includes(customSheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, customSheet];
  customSheet.replaceSync(custom ? themeCss(resolveTheme('custom', custom)) : '');
}

/** Dress the page in the host's theme. */
export function useTheme(plan) {
  if (plan.themeId === 'custom') previewTheme(plan.customTheme);
  else {
    previewTheme(null);
    document.getElementById('theme-css')?.setAttribute('href', new URL(`themes/t/${plan.themeId}.css`, root).pathname);
  }
  document.body.setAttribute('data-pattern', resolveTheme(plan.themeId, plan.customTheme).pattern);
}

/** Open the phone's share sheet, or copy when there isn't one. Says what happened in `status`. */
export async function send(text, status) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  await copy(text, status);
}

export async function copy(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied. Paste it into your chat.';
  } catch {
    status.textContent = "Couldn't copy. Allow copying for this site and try again.";
  }
}

export function calendarButton(plan) {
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

export function cover(plan, kicker, when, where, extra) {
  return h('section', { class: 'cover' },
    h('p', { class: 'kicker' }, kicker),
    h('h1', { class: 'cover-title' }, plan.title),
    h('p', { class: 'cover-meta' }, when),
    h('p', { class: 'cover-meta' }, where),
    h('p', { class: 'cover-meta' }, `Hosted by ${plan.hostName}`),
    extra);
}
