// The planner's form rules. Pure, so the server and the GitHub Pages edition (which runs in the browser) share them.
import { OCCASION_IDS } from './occasions.js';
import { parsePercent } from './money.js';
import { isUsState, STATE_OPTIONS,                  } from './tax.js';
import { isLocalDateTime, isValidTimezone } from './text.js';
import { getTheme, isValidCustomTheme } from './themes.js';
















/** The event itself: what, who, when, where, how many. (The bill is parsed separately by parseBill.) */
export function parseDetails(f                 , needHostName         , fallbackTz        )                                             {
  const errors           = [];
  const text = (k        , max        , label        , required = true) => {
    const v = (f.get(k) ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (required && !v) errors.push(`${label} is required.`);
    if (v.length > max) errors.push(`${label} must be at most ${max} characters.`);
    return v.slice(0, max);
  };
  const occasionRaw = f.get('occasion') ?? 'dinner';
  const occasion = (OCCASION_IDS            ).includes(occasionRaw) ? (occasionRaw            ) : 'dinner';
  const title = text('title', 80, 'Occasion');
  const hostName = needHostName ? text('hostName', 40, 'Your name') : '';
  const venueName = text('venueName', 80, 'Where');
  const venueAddress = text('venueAddress', 160, 'Address', false);
  const venueCity = text('venueCity', 60, 'City');
  const venueState = (f.get('venueState') ?? '').trim().toUpperCase();
  if (!isUsState(venueState) && venueState !== 'XX') errors.push('Pick the state the venue is in (or "Outside the US").');
  const venueZip = (f.get('venueZip') ?? '').trim();
  if (venueZip && !/^\d{5}(-\d{4})?$/.test(venueZip)) errors.push('ZIP code should look like 60607.');
  const startsAtLocal = `${f.get('date') ?? ''}T${f.get('time') ?? ''}`;
  if (!isLocalDateTime(startsAtLocal)) errors.push('Pick a valid date and time.');
  const tzRaw = f.get('timezone') ?? '';
  const timezone = tzRaw && isValidTimezone(tzRaw) ? tzRaw : fallbackTz;
  const capacity = Number(f.get('capacity') ?? '');
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 60) errors.push('Seats must be between 2 and 60.');
  if (errors.length) return { errors };
  return { errors, value: { title, occasion, hostName, startsAtLocal, timezone, venueName, venueAddress, venueCity, venueState, venueZip, capacity } };
}







/** The bill: does Kabu handle it, and if so, tax and tip. Tax may be left blank to use the venue's rate. */
export function parseBill(f                 , requireChoice         )                                          {
  const errors           = [];
  const raw = f.get('billing');
  const billing                 = raw === 'split' || raw === 'off' ? raw : null;
  if (!billing && requireChoice) errors.push('Answer the last question: should Kabu handle the bill?');
  if (billing !== 'split') return errors.length ? { errors } : { errors, value: { billing: 'off', taxRate: null, tipRate: 20_000 } };
  const taxRaw = (f.get('tax') ?? '').trim();
  const taxRate = taxRaw === '' ? null : parsePercent(taxRaw);
  if (taxRaw !== '' && (taxRate === null || taxRate > 30_000)) errors.push('Sales tax must be a percent like 8.875 (0 to 30).');
  const tipRate = parsePercent(f.get('tip') ?? '');
  if (tipRate === null || tipRate > 50_000) errors.push('Tip must be a percent like 20 (0 to 50).');
  if (errors.length) return { errors };
  return { errors, value: { billing: 'split', taxRate, tipRate: tipRate           } };
}

/** "Chicago, IL · checked Aug 2026" from a lookup, for the host to see where the rate came from. */
export function taxSourceLabel(t             )         {
  if (t.rate === null) return '';
  const [y, m] = t.asOf.split('-').map(Number);
  const when = y ? new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  const state = t.place.split(', ').pop() ?? '';
  const where = t.basis === 'state' ? `${STATE_OPTIONS.find(([code]) => code === state)?.[1] ?? state} state average` : t.place;
  return `${where}${when ? ` · checked ${when}` : ''}`;
}

export function parseTheme(f                 )                                                              {
  const themeId = f.get('themeId') ?? '';
  if (themeId === 'custom') {
    const c = { accent: (f.get('accent') ?? '').toUpperCase(), pop: (f.get('pop') ?? '').toUpperCase(), font: f.get('font')             , pattern: f.get('pattern')                 };
    return isValidCustomTheme(c) ? { themeId, customTheme: c } : null;
  }
  return getTheme(themeId) ? { themeId, customTheme: null } : null;
}

/** The rate an event starts with: what the host typed, else the venue's. Says so when there is no rate to use. */
export function decideTax(bill           , est             )                                                             {
  if (bill.billing !== 'split') return { taxRate: 0, taxSource: '' };
  if (bill.taxRate === null) {
    if (est.rate === null) return { error: `We couldn't find the tax for ${est.place || 'that venue'}. Enter the rate from the menu or a receipt.` };
    return { taxRate: est.rate, taxSource: taxSourceLabel(est) };
  }
  return { taxRate: bill.taxRate, taxSource: est.rate === bill.taxRate ? taxSourceLabel(est) : 'Entered by host' };
}
