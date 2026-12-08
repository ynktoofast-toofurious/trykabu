// Concept preview: the finale. The Kabu table fills up, the last chair is yours, and the theme's icon bursts out of it.
// Pure decoration (hidden from screen readers; the recap underneath says it all). Tap or Escape skips it, and people who
// prefer less motion never see it.
import { h } from '../static/dom.js';
import { drawMark } from './marks.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');

// Where the last tap was, so the scene opens from under the finger.
let tap = null;
document.addEventListener('pointerdown', (ev) => { tap = [ev.clientX, ev.clientY]; }, { passive: true });

export function burst(box, mark, many = 34) {
  const reach = Math.min(innerWidth, innerHeight) * 0.55;
  for (let i = 0; i < many; i++) {
    const bit = h('span', { class: `magic-bit bit-${i % 3}` }, drawMark(mark, true));
    // All around, except straight down, where the words are.
    const angle = Math.PI * 0.72 + (i / many) * 1.56 * Math.PI + Math.random() * 0.16;
    const far = reach * (0.45 + Math.random() * 0.75);
    const [x, y, turn, size] = [Math.cos(angle) * far, Math.sin(angle) * far, Math.random() * 540 - 270, 0.6 + Math.random() * 1.1];
    box.append(bit);
    bit.animate([
      { transform: 'translate(-50%, -50%) scale(0)', opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' },
      { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${size}) rotate(${turn}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
      { transform: `translate(calc(-50% + ${x * 1.08}px), calc(-50% + ${y + 90}px)) scale(${size * 0.7}) rotate(${turn * 1.4}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 700, fill: 'both' });
  }
}

/** `logo` is a table logo, `people` how many are seated (this guest is the last one), `lines` what it says. `calm` is a quieter burst. `beforeEnd` runs as the curtain lifts. */
export async function magic({ logo, people, mark, lines, calm, beforeEnd }) {
  if (still.matches || document.hidden) return beforeEnd();
  let skip = () => {};
  const skipped = new Promise((r) => { skip = r; });
  let over = false;
  const wait = (ms) => Promise.race([new Promise((r) => setTimeout(r, ms)), skipped.then(() => { over = true; })]);

  const seats = [...logo.querySelectorAll('.tl-seat')];
  const taken = Math.max(1, Math.min(seats.length, people));
  seats.forEach((s) => s.classList.remove('is-seated'));
  const line = h('p', { class: 'magic-line' }, lines[0]);
  const center = h('div', { class: 'magic-center' }, h('span', { class: 'magic-glow' }), logo);
  const box = h('div', { class: 'magic', 'aria-hidden': 'true', onclick: () => skip() }, center, line);
  const onKey = (ev) => { if (ev.key === 'Escape') skip(); };
  document.addEventListener('keydown', onKey);
  document.body.append(box);

  const [x, y] = tap ?? [innerWidth / 2, innerHeight / 2];
  box.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)` }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' });
  logo.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 600, delay: 180, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.3,1.3)' });
  logo.querySelector('.tl-susan')?.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(900deg)' }], { duration: 3600, easing: 'cubic-bezier(.3,0,.1,1)' });

  await wait(700);
  for (let i = 0; i < taken - 1 && !over; i++) {
    seats[i].classList.add('is-seated');
    await wait(110);
  }
  if (!over) await wait(420);
  if (!over) {
    // Your chair.
    const mine = seats[taken - 1];
    mine.classList.add('is-seated', 'is-mine');
    box.classList.add('is-lit');
    line.textContent = lines[1];
    line.animate([{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    burst(center, mark, calm ? 14 : 34);
    navigator.vibrate?.([14, 50, 26]);
    await wait(2100);
  }
  document.removeEventListener('keydown', onKey);
  beforeEnd();
  await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: over ? 160 : 420, fill: 'forwards', easing: 'ease-in' }).finished;
  box.remove();
}
