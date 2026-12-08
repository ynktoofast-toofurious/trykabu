// GitHub Pages edition: what app.js asks the server for in the full app, answered in the browser.
import { tableFromForm } from '../core/share.js';
import { formatRatePercent, lookupTax } from '../core/tax.js';
import { newId, previewTheme, tableUrl } from './dom.js';
import { askToKeep, saveTable } from './store.js';

globalThis.kabuStatic = {
  previewTheme,

  lookupTax(where) {
    const t = lookupTax(where);
    return { rate: t.rate, percent: t.rate === null ? '' : formatRatePercent(t.rate).replace('%', ''), label: t.label, note: t.note };
  },

  /** Save the table and open it. Returns a sentence when something is wrong. */
  create(form) {
    const r = tableFromForm(form, newId(), 'America/Chicago');
    if (!r.value) return r.errors.join(' ');
    if (!saveTable(r.value)) return "Your browser won't let Kabu save here. Leave private browsing, or open trykabu.com in Safari or Chrome.";
    askToKeep();
    location.assign(tableUrl(`t${r.value.plan.id}`));
    return '';
  },
};
