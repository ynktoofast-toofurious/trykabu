// Integer-cent money helpers. Pure functions, no I/O, no floats in results.


export const RATE_SCALE = 100_000; // 100% expressed in thousandths of a percent

/** Strictly parse "12", "12.5", "12.50", "$1,234.56" into cents. Returns null when invalid or negative. */
export function parseMoney(input        )               {
  const s = String(input ?? '').trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** Parse a percent like "8.875" or "20" into thousandths of a percent. Range 0–100%. */
export function parsePercent(input        )              {
  const s = String(input ?? '').trim().replace(/%$/, '');
  if (!/^\d{1,3}(\.\d{1,3})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const rate = Number(whole) * 1000 + Number(frac.padEnd(3, '0'));
  return rate <= RATE_SCALE ? rate : null;
}

export function formatMoney(cents       )         {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}

/** "12.50" without a currency sign, for form fields and payment deep links. */
export function centsToDecimal(cents       )         {
  const abs = Math.abs(Math.trunc(cents));
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function formatPercent(rate      )         {
  const whole = Math.floor(rate / 1000);
  const frac = String(rate % 1000).padStart(3, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}%` : `${whole}%`;
}

/** cents × rate, rounded half-up to the nearest cent. Inputs must be non-negative integers. */
export function percentOf(cents       , rate      )        {
  assertNonNegInt(cents, 'cents');
  assertNonNegInt(rate, 'rate');
  const n = BigInt(cents) * BigInt(rate);
  return Number((n + BigInt(RATE_SCALE / 2)) / BigInt(RATE_SCALE));
}

/**
 * Split `total` into integer parts proportional to `weights` (largest-remainder method).
 * The parts ALWAYS sum to `total`. Ties go to the lower index, so results are deterministic.
 * If every weight is zero the total is split evenly.
 */
export function allocate(total       , weights                   )          {
  assertNonNegInt(total, 'total');
  if (weights.length === 0) {
    if (total !== 0) throw new Error('allocate: cannot allocate a non-zero total to nobody');
    return [];
  }
  weights.forEach((w) => assertNonNegInt(w, 'weight'));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return splitEvenly(total, weights.length);
  const T = BigInt(total);
  const S = BigInt(sum);
  const parts = weights.map((w) => T * BigInt(w) / S);
  const remainders = weights.map((w, i) => ({ i, r: (T * BigInt(w)) % S }));
  let left = total - parts.reduce((a, b) => a + Number(b), 0);
  remainders.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  const out = parts.map(Number);
  for (const { i } of remainders) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

export function splitEvenly(total       , n        )          {
  assertNonNegInt(total, 'total');
  if (!Number.isInteger(n) || n <= 0) throw new Error('splitEvenly: n must be a positive integer');
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

export function sum(values                   )         {
  return values.reduce((a, b) => a + b, 0);
}

function assertNonNegInt(v        , label        )       {
  if (!Number.isSafeInteger(v) || v < 0) throw new Error(`${label} must be a non-negative safe integer, got ${v}`);
}
