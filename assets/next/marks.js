// Concept preview: what lights up when a guest taps a dish. Each theme has its own (markFor in src/core/party.ts).
// `fill` is hollow until tapped; `line` is always drawn. All on a 24 by 24 grid.
const DRAWINGS = {
  heart: { fill: 'M12 20.5S4.500 16 2.400 11.400C.9 7.900 2.900 4.200 6.600 4.200c2.300 0 4 1.300 5.400 3.200 1.400-1.900 3.100-3.200 5.400-3.200 3.700 0 5.700 3.700 4.200 7.200C19.500 16 12 20.500 12 20.500z' },
  bolt: { fill: 'M13.500 2 4.500 13.500h6L9 22l10-12.500h-6.500z' },
  star: { fill: 'M12 2.500l2.900 6.200 6.600.8-4.900 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700-4.900-4.600 6.600-.8z' },
  sparkle: { fill: 'M12 2c1 6.500 3.500 9 10 10-6.500 1-9 3.500-10 10-1-6.500-3.500-9-10-10 6.500-1 9-3.500 10-10z' },
  flame: { fill: 'M12 2c.5 4 6 6.500 6 12.200A6 6 0 0 1 6 14.200c0-2.500 1.300-4.200 2.600-5.700.2 1.500.7 2.300 1.500 2.700C9.800 8 10.300 5 12 2z' },
  leaf: { fill: 'M20.500 3.500C11 3 4.500 7 4.500 13.500c0 3.700 2.500 6 5.800 6 7.700 0 10.500-8 10.200-16z', line: 'M3 21.500C6 17 10 13 14.500 10' },
  cherry: { fill: 'M7 13a4 4 0 1 0 .01 0zM17 14a4 4 0 1 0 .01 0z', line: 'M7 13c.8-4.500 4-8.500 9.500-10.500-1.500 3.500-1 7.500.5 11.500' },
  glass: { fill: 'M4 3.500h16l-8 10z', line: 'M12 13.500V21M8 21h8' },
  cake: { fill: 'M4 12h16v8.500H4zM12 2.500c1.600 2 1.600 3.700 0 4.300-1.600-.6-1.600-2.300 0-4.300z', line: 'M12 7v5' },
  sun: { fill: 'M12 7a5 5 0 1 0 .01 0z', line: 'M12 1.500V4M12 20v2.500M1.500 12H4M20 12h2.500M4.600 4.600l1.700 1.700M17.700 17.700l1.700 1.700M4.600 19.400l1.700-1.700M17.700 6.300l1.700-1.700' },
  diamond: { fill: 'M6.500 4h11L22 9.500 12 21 2 9.500z', line: 'M2 9.500h20' },
  cap: { fill: 'M12 4 1.500 9.500 12 15l10.500-5.500z', line: 'M6 12.500V17c3.500 2.500 8.500 2.500 12 0v-4.500' },
  lemon: { fill: 'M1.500 12c2.500-.5 2.500-6.500 10.500-6.500S20 11.500 22.500 12c-2.500.5-2.500 6.500-10.500 6.500S4 12.500 1.500 12z' },
  flower: { fill: 'M12 2a4 4 0 1 0 .01 0zM18 8a4 4 0 1 0 .01 0zM12 14a4 4 0 1 0 .01 0zM6 8a4 4 0 1 0 .01 0z' },
  crown: { fill: 'M3 18.500V7l5 4 4-7 4 7 5-4v11.500z' },
  lock: { fill: 'M5 11h14v9.500H5z', line: 'M8 11V7.500a4 4 0 0 1 8 0V11' },
  tick: { line: 'M4.500 12.500l5 5L19.500 7' },
  plate: { fill: 'M12 3a9 9 0 1 0 .01 0z' },
};

const SVG = 'http://www.w3.org/2000/svg';

export function drawMark(name, on = false) {
  const svg = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: `mark${on ? ' is-on' : ''}`, 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
  const d = DRAWINGS[name] ?? DRAWINGS.heart;
  for (const part of ['fill', 'line']) {
    if (!d[part]) continue;
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('class', `mark-${part}`);
    path.setAttribute('d', d[part]);
    svg.append(path);
  }
  return svg;
}

/** "The Blue Door Brunch" -> "BD": stands in until the host adds the venue's logo. */
export const initials = (name) => {
  const words = name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w) && !/^(the|and|of)$/i.test(w));
  return words.slice(0, 2).map((w) => [...w][0].toUpperCase()).join('') || [...name][0] || '';
};
