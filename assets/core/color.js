// Color math for the theme engine (WCAG 2.x relative luminance and contrast). Pure functions.



export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function parseHex(hex        )      {
  if (!HEX_RE.test(hex)) throw new Error(`Invalid hex color: ${hex}`);
  return { r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
}

export function toHex({ r, g, b }     )         {
  const h = (n        ) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

/** Linear blend: t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a        , b        , t        )         {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
}

export function luminance(hex        )         {
  const { r, g, b } = parseHex(hex);
  const lin = (c        ) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a        , b        )         {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export const NEAR_BLACK = '#141414';
export const NEAR_WHITE = '#FFFFFF';

/** Black-ish or white text, whichever reads better on `bg`. One of them always clears 4.5:1. */
export function pickInk(bg        )         {
  const soft = contrast(NEAR_BLACK, bg) >= contrast(NEAR_WHITE, bg) ? NEAR_BLACK : NEAR_WHITE;
  if (contrast(soft, bg) >= 4.5) return soft;
  // Mid-tones: pure black or white always clears 4.58:1.
  return contrast('#000000', bg) >= contrast('#FFFFFF', bg) ? '#000000' : '#FFFFFF';
}

/** Push `fg` toward black or white (whichever direction helps) until it clears `min` against `bg`. */
export function ensureContrast(fg        , bg        , min = 4.5)         {
  if (contrast(fg, bg) >= min) return fg.toUpperCase();
  const target = luminance(bg) > 0.18 ? '#000000' : '#FFFFFF';
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const candidate = mix(fg, target, t);
    if (contrast(candidate, bg) >= min) return candidate;
  }
  return target;
}
