// Theme engine. Two layers, never mixed up:
//   1. App mode: system | light | dark. A viewer preference, applies everywhere.
//   2. Event theme: the host's pick for their event (registry or custom). Every theme ships a
//      light AND a dark variant, so the host's vibe survives the guest's light/dark preference.
// All theme output is CSS custom properties served as stylesheets (CSP: style-src 'self').
import { contrast, ensureContrast, HEX_RE, mix, pickInk } from './color.js';














/** soft = refined (hairlines, soft shadows, no tilt). bold = sticker energy (ink borders, hard offset shadows). */













export const SHAPE_VARS                             = {
  soft: '--bw:1.5px;--bw-cover:0px;--tilt:0deg;--display-weight:600;--radius:22px;'
    + '--shadow:0 22px 48px -26px color-mix(in srgb, var(--ink) 60%, transparent);'
    + '--hover-shadow:0 10px 22px -12px color-mix(in srgb, var(--ink) 55%, transparent)',
  bold: '--bw:2px;--bw-cover:3px;--tilt:-3deg;--display-weight:800;--radius:20px;'
    + '--shadow:6px 6px 0 var(--pop);--hover-shadow:3px 3px 0 var(--ink)',
};

export const FONTS              = ['brand', 'grotesk', 'serif', 'mono', 'rounded'];
export const PATTERNS                 = ['none', 'dots', 'grid', 'stripes', 'waves', 'confetti', 'checker'];

export const FONT_LABELS                            = {
  brand: 'Loud (Unbounded)',
  grotesk: 'Clean (Inter)',
  serif: 'Classy (serif)',
  mono: 'Techy (mono)',
  rounded: 'Soft (rounded)',
};

export const PATTERN_LABELS                               = {
  none: 'None',
  dots: 'Dots',
  grid: 'Grid',
  stripes: 'Stripes',
  waves: 'Waves',
  confetti: 'Confetti',
  checker: 'Gingham',
};

export const FONT_STACKS                            = {
  brand: "'Unbounded', 'Archivo Black', 'Arial Black', system-ui, sans-serif",
  grotesk: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  serif: "'Fraunces', Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif",
};

const t = (bg        , surface        , ink        , muted        , line        , accent        , accentInk        , pop        , popInk        )              =>
  ({ bg, surface, ink, muted, line, accent, accentInk, pop, popInk });

export const DEFAULT_THEME_ID = 'supper-club';

export const THEMES                   = [
  {
    id: 'supper-club', name: 'Supper Club', vibe: 'The Kabu house style. Candlelight, wine, a long table.', font: 'serif', pattern: 'none', shape: 'soft',
    light: t('#FFF8EC', '#FFFFFF', '#3B0D1C', '#7A4A4F', '#EAD9C4', '#C2341C', '#FFFFFF', '#FFD966', '#3B0D1C'),
    dark: t('#1C0A10', '#2A121A', '#FFF3E4', '#D4B4B8', '#44242D', '#F0674A', '#1C0A10', '#FFD966', '#1C0A10'),
  },
  {
    id: 'main-character', name: 'Main Character', vibe: 'Loud, lime, unbothered.', font: 'brand', pattern: 'none', shape: 'bold',
    light: t('#FAFAF5', '#FFFFFF', '#141414', '#55554F', '#E4E4DC', '#C8F135', '#141414', '#FF5A1F', '#141414'),
    dark: t('#141414', '#1F1F1F', '#F5F5F0', '#B8B8B0', '#333333', '#C8F135', '#141414', '#FF5A1F', '#141414'),
  },
  {
    id: 'disco-nap', name: 'Disco Nap', vibe: 'Glitter, but make it dinner.', font: 'brand', pattern: 'confetti', shape: 'bold',
    light: t('#F6F0FF', '#FFFFFF', '#1A0F2E', '#5B4A78', '#E2D6F5', '#7B1FD1', '#FFFFFF', '#FFD23F', '#1A0F2E'),
    dark: t('#140B24', '#21153A', '#F4EEFF', '#BFB0DD', '#3A2C57', '#C77DFF', '#140B24', '#FFD23F', '#140B24'),
  },
  {
    id: 'matcha', name: 'Matcha', vibe: 'Soft-spoken, very green.', font: 'rounded', pattern: 'dots', shape: 'soft',
    light: t('#F3F7EC', '#FFFFFF', '#1E2A14', '#4F5E43', '#DCE6CF', '#4A7326', '#FFFFFF', '#F2C4C8', '#1E2A14'),
    dark: t('#12190C', '#1C2615', '#EEF4E6', '#B3C2A3', '#304025', '#9CCB6B', '#12190C', '#F2C4C8', '#12190C'),
  },
  {
    id: 'cherry-coded', name: 'Cherry Coded', vibe: 'Red lip, red wine.', font: 'serif', pattern: 'none', shape: 'soft',
    light: t('#FFF1F2', '#FFFFFF', '#2B0A10', '#6E3B44', '#F5D5DA', '#C8102E', '#FFFFFF', '#FFB3C1', '#2B0A10'),
    dark: t('#1C070B', '#2A0E14', '#FFEFF1', '#E0B3BB', '#4A1C25', '#FF4D6D', '#1C070B', '#FFB3C1', '#1C070B'),
  },
  {
    id: 'spritz-hour', name: 'Spritz Hour', vibe: 'Orange you glad you came.', font: 'grotesk', pattern: 'stripes', shape: 'bold',
    light: t('#FFF4EA', '#FFFFFF', '#2A1405', '#6B4A33', '#F6DCC5', '#F25C05', '#1A0B02', '#2EC4B6', '#08201E'),
    dark: t('#1E0F04', '#2B170A', '#FFF1E6', '#E3C2A8', '#47301F', '#FF7A2F', '#1E0F04', '#2EC4B6', '#08201E'),
  },
  {
    id: 'y2k-chrome', name: 'Y2K Chrome', vibe: 'Flip phone, frosted tips.', font: 'mono', pattern: 'grid', shape: 'bold',
    light: t('#EEF1F5', '#FFFFFF', '#12161C', '#4C5563', '#D3D9E2', '#00C2FF', '#001A24', '#FF3EA5', '#1A0010'),
    dark: t('#0D1117', '#161B22', '#E8EDF2', '#A3ADBA', '#2A323D', '#00C2FF', '#001A24', '#FF3EA5', '#1A0010'),
  },
  {
    id: 'birthday-cake', name: 'Birthday Cake', vibe: 'Sprinkles are mandatory.', font: 'rounded', pattern: 'confetti', shape: 'bold',
    light: t('#FFF5FA', '#FFFFFF', '#2E1424', '#6E4A5F', '#F7D9E8', '#FF6FB5', '#2E1424', '#7FD8FF', '#0E2A36'),
    dark: t('#22101A', '#301826', '#FFF0F7', '#E2B9CF', '#4A2A3C', '#FF6FB5', '#22101A', '#7FD8FF', '#0E2A36'),
  },
  {
    id: 'after-hours', name: 'After Hours', vibe: 'Gold on navy, phones face down.', font: 'serif', pattern: 'stripes', shape: 'soft',
    light: t('#F4F2EA', '#FFFFFF', '#0F1A33', '#4A5470', '#E0DCCB', '#0F1A33', '#F2C14E', '#F2C14E', '#0F1A33'),
    dark: t('#0A1226', '#121D38', '#F3EFE2', '#B7B2A0', '#24304F', '#F2C14E', '#0A1226', '#6C8CFF', '#0A1226'),
  },
  {
    id: 'brunch-club', name: 'Brunch Club', vibe: 'Mimosas, plural.', font: 'serif', pattern: 'waves', shape: 'soft',
    light: t('#FFF8E1', '#FFFFFF', '#2B1A07', '#6A5536', '#F2E3B8', '#FFC93C', '#2B1A07', '#C21F35', '#FFFFFF'),
    dark: t('#1F1606', '#2B200C', '#FFF6DC', '#D9C79A', '#463718', '#FFC93C', '#1F1606', '#FF5A6E', '#1F1606'),
  },
  {
    id: 'bach-energy', name: 'Bach Energy', vibe: 'Last fling, first round.', font: 'brand', pattern: 'checker', shape: 'bold',
    light: t('#FFF0F8', '#FFFFFF', '#1A0A12', '#6A3E55', '#F7D2E6', '#FF1F8E', '#1A0A12', '#141414', '#FFFFFF'),
    dark: t('#170711', '#240C1B', '#FFEAF5', '#E6B3CF', '#43203A', '#FF1F8E', '#170711', '#FFFFFF', '#170711'),
  },
  {
    id: 'honor-roll', name: 'Honor Roll', vibe: 'Cap, gown, appetizers.', font: 'grotesk', pattern: 'stripes', shape: 'bold',
    light: t('#F2F5FF', '#FFFFFF', '#0B1640', '#44507A', '#D7DEF5', '#1D3FD8', '#FFFFFF', '#FFC72C', '#0B1640'),
    dark: t('#08102E', '#0F1A44', '#EEF1FF', '#AEB8E0', '#23306A', '#7D95FF', '#08102E', '#FFC72C', '#08102E'),
  },
  {
    id: 'coastal', name: 'Coastal', vibe: 'Linen shirts and lemons.', font: 'serif', pattern: 'waves', shape: 'soft',
    light: t('#F1F7F9', '#FFFFFF', '#0E2A33', '#45626B', '#D3E4E9', '#0B6E89', '#FFFFFF', '#F6E27F', '#0E2A33'),
    dark: t('#08191F', '#0F252D', '#E9F5F8', '#A6C3CB', '#1F3E48', '#4FC3E0', '#08191F', '#F6E27F', '#08191F'),
  },
  {
    id: 'gothic-dinner', name: 'Gothic Dinner', vibe: 'Candles. No notes.', font: 'serif', pattern: 'none', shape: 'soft',
    light: t('#F3EFEF', '#FFFFFF', '#120A0A', '#5A4C4C', '#DED4D4', '#120A0A', '#F3EFEF', '#8B0000', '#FFFFFF'),
    dark: t('#0B0707', '#160E0E', '#EFE6E6', '#B5A6A6', '#2E2020', '#B3001B', '#FFFFFF', '#EFE6E6', '#0B0707'),
  },
  {
    id: 'picnic-check', name: 'Picnic Check', vibe: 'Gingham season.', font: 'rounded', pattern: 'checker', shape: 'bold',
    light: t('#FFF9F5', '#FFFFFF', '#2A0D0D', '#6B4545', '#F2DCDC', '#C72222', '#FFFFFF', '#F77F00', '#2A0D0D'),
    dark: t('#1D0A0A', '#2A1111', '#FFF1F1', '#E0B7B7', '#4A2222', '#FF5C5C', '#1D0A0A', '#FFB703', '#1D0A0A'),
  },
  {
    id: 'kin-la-belle', name: 'Kin la Belle', vibe: 'Palm, gold and a long table.', font: 'grotesk', pattern: 'stripes', shape: 'bold',
    light: t('#F7F1E6', '#FFFFFF', '#12352A', '#3F5E53', '#E3D9C6', '#12352A', '#F5A524', '#C93450', '#FFFFFF'),
    dark: t('#0B211A', '#123026', '#F7F1E6', '#BFD0C6', '#24473A', '#F5A524', '#0B211A', '#E0566E', '#0B211A'),
  },
  {
    id: 'clean-plate', name: 'Clean Plate', vibe: 'Calm, monochrome, no fuss.', font: 'grotesk', pattern: 'none', shape: 'soft',
    light: t('#FFFFFF', '#F6F6F4', '#111111', '#555555', '#E5E5E2', '#111111', '#FFFFFF', '#E5E5E2', '#111111'),
    dark: t('#0E0E0E', '#1A1A1A', '#F2F2F2', '#A8A8A8', '#2E2E2E', '#F2F2F2', '#0E0E0E', '#2E2E2E', '#F2F2F2'),
  },
];

const BY_ID = new Map(THEMES.map((th) => [th.id, th]));

export function getTheme(id        )                    {
  return BY_ID.get(id);
}

/** The pairs that must stay readable. Used by the contrast guard in tests and the custom builder. */
export const CONTRAST_PAIRS                                                = [
  ['ink', 'bg'], ['ink', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['accentInk', 'accent'], ['popInk', 'pop'],
];

export function contrastFailures(tokens             , min = 4.5)           {
  return CONTRAST_PAIRS.filter(([fg, bg]) => contrast(tokens[fg], tokens[bg]) < min)
    .map(([fg, bg]) => `${fg}/${bg} ${contrast(tokens[fg], tokens[bg]).toFixed(2)}`);
}

export function isValidCustomTheme(c         )                   {
  if (!c || typeof c !== 'object') return false;
  const x = c                           ;
  return typeof x.accent === 'string' && HEX_RE.test(x.accent)
    && typeof x.pop === 'string' && HEX_RE.test(x.pop)
    && FONTS.includes(x.font             )
    && PATTERNS.includes(x.pattern                );
}

/** Build a full, contrast-safe light + dark theme from two colors the host picked. */
export function buildCustomTheme(c             )        {
  const accent = c.accent.toUpperCase();
  const pop = c.pop.toUpperCase();
  const lightBg = mix(accent, '#FFFFFF', 0.93);
  const lightInk = ensureContrast(mix(accent, '#000000', 0.86), lightBg, 7);
  const lightSurface = '#FFFFFF';
  const darkBg = mix(accent, '#000000', 0.88);
  const darkSurface = mix(accent, '#000000', 0.8);
  const darkInk = ensureContrast(mix(accent, '#FFFFFF', 0.92), darkSurface, 7);
  const light              = {
    bg: lightBg,
    surface: lightSurface,
    ink: lightInk,
    muted: ensureContrast(mix(lightInk, lightBg, 0.35), lightBg, 4.6),
    line: mix(accent, '#FFFFFF', 0.8),
    accent,
    accentInk: pickInk(accent),
    pop,
    popInk: pickInk(pop),
  };
  const dark              = {
    bg: darkBg,
    surface: darkSurface,
    ink: darkInk,
    muted: ensureContrast(mix(darkInk, darkSurface, 0.35), darkSurface, 4.6),
    line: mix(accent, '#000000', 0.65),
    accent,
    accentInk: pickInk(accent),
    pop,
    popInk: pickInk(pop),
  };
  const shape             = c.font === 'serif' || c.font === 'rounded' ? 'soft' : 'bold';
  return { id: 'custom', name: 'Your theme', vibe: 'Made by the host.', font: c.font, pattern: c.pattern, shape, light, dark };
}

export function resolveTheme(themeId        , custom                    )        {
  if (themeId === 'custom' && custom && isValidCustomTheme(custom)) return buildCustomTheme(custom);
  return getTheme(themeId) ?? (getTheme(DEFAULT_THEME_ID)         );
}

function vars(tk             , scheme                  )         {
  return [
    `color-scheme:${scheme}`,
    `--bg:${tk.bg}`, `--surface:${tk.surface}`, `--ink:${tk.ink}`, `--muted:${tk.muted}`, `--line:${tk.line}`,
    `--accent:${tk.accent}`, `--accent-ink:${tk.accentInk}`, `--pop:${tk.pop}`, `--pop-ink:${tk.popInk}`,
  ].join(';');
}

/** Stylesheet for one theme. Loaded after app.css so it overrides the brand chrome. */
export function themeCss(theme       )         {
  return [
    `/* Kabu theme: ${theme.name} */`,
    `:root{--font-display:${FONT_STACKS[theme.font]};${SHAPE_VARS[theme.shape]}}`,
    `:root,:root[data-mode="light"]{${vars(theme.light, 'light')}}`,
    `:root[data-mode="dark"]{${vars(theme.dark, 'dark')}}`,
    `@media (prefers-color-scheme: dark){:root[data-mode="system"]{${vars(theme.dark, 'dark')}}}`,
    '',
  ].join('\n');
}

/** Swatch classes for the theme picker: .sw-<id> exposes --sw-* in the viewer's current mode. */
export function catalogCss(themes                   = THEMES)         {
  const sw = (tk             ) => `--sw-bg:${tk.bg};--sw-ink:${tk.ink};--sw-accent:${tk.accent};--sw-pop:${tk.pop};--sw-line:${tk.line}`;
  const out           = ['/* Kabu theme catalog swatches */'];
  for (const th of themes) {
    out.push(`.sw-${th.id}{${sw(th.light)};--sw-font:${FONT_STACKS[th.font]}}`);
    out.push(`:root[data-mode="dark"] .sw-${th.id}{${sw(th.dark)}}`);
    out.push(`@media (prefers-color-scheme: dark){:root[data-mode="system"] .sw-${th.id}{${sw(th.dark)}}}`);
  }
  return out.join('\n') + '\n';
}
