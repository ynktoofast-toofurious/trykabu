// Sales tax from the venue's location. Pure data + lookup, no I/O.
//
// How it is used: the host's ESTIMATE uses the venue's rate; the FINAL split always uses the tax printed on
// the receipt (see ledger.ts actualTaxCents), so a stale table can never make anyone pay the wrong amount.
// Rates change (Chicago changed in Aug 2026), so every entry carries its source and the date it was checked,
// the UI shows that date, and the host can always override. For production, wire a live ZIP-level provider
// behind src/adapters/tax/provider.ts and keep this table as the offline fallback.


















const TF_STATES_2026 = 'https://taxfoundation.org/data/all/state/2026-sales-tax-rates-midyear/';
const TF_MEALS_2024 = 'https://taxfoundation.org/blog/meal-taxes-prepared-food-restaurant/';
const CHICAGO_2026 = 'https://sales.tax/sales-tax-updates/chicago-sales-tax-10-5-percent-nita-august-2026/';

const pct = (p        )       => Math.round(p * 1000);

/** State + average local sales tax (Tax Foundation, July 1, 2026). An average: the venue's city may differ. */
export const STATES                                                                    = {
  AL: { name: 'Alabama', combined: 9.46 }, AK: { name: 'Alaska', combined: 1.82, note: 'Alaska has no state sales tax; local rates vary a lot.' },
  AZ: { name: 'Arizona', combined: 8.54 }, AR: { name: 'Arkansas', combined: 9.48 }, CA: { name: 'California', combined: 9.03 },
  CO: { name: 'Colorado', combined: 7.89 }, CT: { name: 'Connecticut', combined: 6.35, note: 'Restaurant meals can be taxed above the general rate here.' },
  DE: { name: 'Delaware', combined: 0 }, DC: { name: 'District of Columbia', combined: 6, note: 'Restaurant meals in DC are taxed at 10%.' },
  FL: { name: 'Florida', combined: 6.98 }, GA: { name: 'Georgia', combined: 7.56 }, HI: { name: 'Hawaii', combined: 4.5 },
  ID: { name: 'Idaho', combined: 6.03 }, IL: { name: 'Illinois', combined: 8.98 }, IN: { name: 'Indiana', combined: 7, note: 'Some counties add a food and beverage tax.' },
  IA: { name: 'Iowa', combined: 6.94 }, KS: { name: 'Kansas', combined: 8.71 }, KY: { name: 'Kentucky', combined: 6 },
  LA: { name: 'Louisiana', combined: 10.13 }, ME: { name: 'Maine', combined: 5.5, note: 'Maine taxes prepared meals above the general rate.' },
  MD: { name: 'Maryland', combined: 6 }, MA: { name: 'Massachusetts', combined: 6.25, note: 'Many towns add a 0.75% local meals tax.' },
  MI: { name: 'Michigan', combined: 6 }, MN: { name: 'Minnesota', combined: 8.14 }, MS: { name: 'Mississippi', combined: 7.06 },
  MO: { name: 'Missouri', combined: 8.44 }, MT: { name: 'Montana', combined: 0, note: 'Some resort towns add a local tax.' },
  NE: { name: 'Nebraska', combined: 6.98 }, NV: { name: 'Nevada', combined: 8.24 },
  NH: { name: 'New Hampshire', combined: 0, note: 'No sales tax, but restaurant meals have their own meals tax. Enter the rate from the venue.' },
  NJ: { name: 'New Jersey', combined: 6.6 }, NM: { name: 'New Mexico', combined: 7.68 }, NY: { name: 'New York', combined: 8.54 },
  NC: { name: 'North Carolina', combined: 7.1, note: 'Some counties add a prepared-food tax.' }, ND: { name: 'North Dakota', combined: 7.09 },
  OH: { name: 'Ohio', combined: 7.29 }, OK: { name: 'Oklahoma', combined: 9.06 }, OR: { name: 'Oregon', combined: 0 },
  PA: { name: 'Pennsylvania', combined: 6.34 }, RI: { name: 'Rhode Island', combined: 7, note: 'Restaurant meals carry an extra 1% meals tax.' },
  SC: { name: 'South Carolina', combined: 7.49 }, SD: { name: 'South Dakota', combined: 6.11 }, TN: { name: 'Tennessee', combined: 9.61 },
  TX: { name: 'Texas', combined: 8.2 }, UT: { name: 'Utah', combined: 7.42 }, VT: { name: 'Vermont', combined: 6.43, note: 'Vermont has a separate, higher meals tax.' },
  VA: { name: 'Virginia', combined: 5.77, note: 'Many cities add a local meals tax.' }, WA: { name: 'Washington', combined: 9.57 },
  WV: { name: 'West Virginia', combined: 6.6 }, WI: { name: 'Wisconsin', combined: 5.72 }, WY: { name: 'Wyoming', combined: 5.39 },
};

/** States where we can't give a trustworthy restaurant rate from averages alone: ask the host. */
const ASK_HOST = new Set(['NH']);












// Meals tax (sales tax + any extra meals tax) in the 50 largest US cities: Tax Foundation, Aug 2024,
// except where a newer source is cited. Older entries are shown with their date so hosts can double-check.
const C = (city        , state        , sales        , meals = 0, extra                    = {})           =>
  ({ city, state, sales, meals, asOf: '2024-08', source: TF_MEALS_2024, ...extra });

export const CITY_RATES                      = [
  C('New York', 'NY', 8.875, 0, { aliases: ['new york city', 'nyc', 'manhattan', 'brooklyn', 'queens', 'bronx', 'the bronx', 'staten island'] }),
  C('Los Angeles', 'CA', 9.5, 0, { aliases: ['la'] }),
  C('Chicago', 'IL', 10.5, 0.5, { asOf: '2026-08', source: CHICAGO_2026, note: '12% downtown, where the 1% MPEA food and beverage tax also applies.' }),
  C('Houston', 'TX', 8.25), C('Phoenix', 'AZ', 8.6), C('Philadelphia', 'PA', 8, 0, { aliases: ['philly'] }), C('San Antonio', 'TX', 8.25),
  C('San Diego', 'CA', 7.75), C('Dallas', 'TX', 8.25), C('Jacksonville', 'FL', 7.5), C('Austin', 'TX', 8.25), C('Fort Worth', 'TX', 8.25),
  C('San Jose', 'CA', 9.375), C('Columbus', 'OH', 7.5), C('Charlotte', 'NC', 7.25, 1), C('Indianapolis', 'IN', 7, 2),
  C('San Francisco', 'CA', 8.625, 0, { aliases: ['sf'] }), C('Seattle', 'WA', 10.35), C('Denver', 'CO', 4, 4, { note: 'Denver taxes prepared food at a lower city rate than other goods.' }),
  C('Oklahoma City', 'OK', 8.625, 0, { aliases: ['okc'] }), C('Nashville', 'TN', 9.25), C('Washington', 'DC', 6, 4, { aliases: ['washington dc', 'dc', 'district of columbia'] }),
  C('El Paso', 'TX', 8.25), C('Las Vegas', 'NV', 8.375, 0, { aliases: ['vegas'] }), C('Boston', 'MA', 6.25, 0.75), C('Detroit', 'MI', 6),
  C('Portland', 'OR', 0), C('Louisville', 'KY', 6), C('Memphis', 'TN', 9.75), C('Baltimore', 'MD', 6), C('Milwaukee', 'WI', 7.9, 0.5),
  C('Albuquerque', 'NM', 7.625), C('Tucson', 'AZ', 8.7), C('Fresno', 'CA', 8.35), C('Sacramento', 'CA', 8.75), C('Mesa', 'AZ', 8.3),
  C('Atlanta', 'GA', 8.9, 0, { aliases: ['atl'] }), C('Kansas City', 'MO', 8.85, 2, { note: 'The part of the city in Cass County is a little higher.' }),
  C('Colorado Springs', 'CO', 8.2), C('Omaha', 'NE', 7, 2.5), C('Raleigh', 'NC', 7.25, 1), C('Miami', 'FL', 7, 2),
  C('Virginia Beach', 'VA', 6, 5.5), C('Long Beach', 'CA', 10.25), C('Oakland', 'CA', 10.25), C('Minneapolis', 'MN', 9.025, 3),
  C('Bakersfield', 'CA', 8.25), C('Tulsa', 'OK', 8.517), C('Tampa', 'FL', 7.5), C('Arlington', 'TX', 8.25),
];

export function normalizePlace(s        )         {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\./g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^saint /, 'st ');
}

const CITY_INDEX = new Map                  ();
for (const c of CITY_RATES) {
  for (const name of [c.city, ...(c.aliases ?? [])]) CITY_INDEX.set(`${normalizePlace(name)}|${c.state}`, c);
}

export function formatRatePercent(rate      )         {
  const whole = Math.floor(rate / 1000);
  const frac = String(rate % 1000).padStart(3, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}%` : `${whole}%`;
}

const monthLabel = (asOf        )         => {
  const [y, m] = asOf.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export function isUsState(code        )          {
  return Object.prototype.hasOwnProperty.call(STATES, code);
}

/** Best estimate of the tax on a restaurant meal at this venue. */
export function lookupTax(loc               )              {
  const state = String(loc.state ?? '').toUpperCase();
  const city = String(loc.city ?? '').trim();
  if (!isUsState(state)) {
    return { rate: null, basis: 'none', place: city, label: "We can't look up tax outside the US yet. Enter the rate on the menu or receipt.", note: '', asOf: '', source: '' };
  }
  const place = city ? `${city}, ${state}` : STATES[state].name;
  const hit = CITY_INDEX.get(`${normalizePlace(city)}|${state}`);
  if (hit) {
    const rate = pct(hit.sales + hit.meals);
    return {
      rate,
      basis: 'city',
      place: `${hit.city}, ${hit.state}`,
      label: `${hit.city}, ${hit.state}: ${formatRatePercent(rate)} on restaurant meals (checked ${monthLabel(hit.asOf)}).`,
      note: hit.note ?? '',
      asOf: hit.asOf,
      source: hit.source,
    };
  }
  const s = STATES[state];
  if (ASK_HOST.has(state)) {
    return { rate: null, basis: 'none', place, label: s.note ?? 'Enter the rate from the venue.', note: '', asOf: '2026-07', source: TF_STATES_2026 };
  }
  const rate = pct(s.combined);
  return {
    rate,
    basis: 'state',
    place,
    label: `About ${formatRatePercent(rate)}: the average sales tax in ${s.name} (Jul 2026). Your venue's exact rate may differ.`,
    note: s.note ?? '',
    asOf: '2026-07',
    source: TF_STATES_2026,
  };
}

export const STATE_OPTIONS                                      = Object.entries(STATES)
  .map(([code, v]) => [code, v.name]                    )
  .sort((a, b) => a[1].localeCompare(b[1]));
