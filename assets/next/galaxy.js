// Concept preview: the party as a little galaxy. The Kabu table sits in the middle, everyone who's coming orbits it, and
// what they said pops up next to them. The stars are decoration on a canvas; the people are real buttons on top of it.
import { ago, faces, masked, tableNotes } from '../core/party.js';
import { HOST_ID } from '../core/share.js';
import { resolveTheme } from '../core/themes.js';
import { h } from '../static/dom.js';
import { initials } from './marks.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const ROLL = -0.17; // a little crooked, like the real one
const CAMERA = 3.1; // closer means more perspective
const SPEED = -0.19; // radians a second; the arms trail behind
const MOST = 18; // people drawn; everyone is in the list below it
const TRIP = 1900; // ms to fly in
const TURN = 4600; // ms before older words take turns
const PIN = 6500; // ms a tapped person's words stay
const [COS, SIN] = [Math.cos(ROLL), Math.sin(ROLL)];

const ease = (k) => 1 - (1 - k) ** 3;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The same sky every time. */
function dice(seed) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, bell: () => (next() + next() + next() - 1.5) / 1.5 };
}

function makeSky() {
  const { next, bell } = dice(7);
  // Two arms: one in the party's main color, one in its second.
  const onArm = (i, far, spread) => ({ r: 0.34 + far * 1.1, angle: (i % 2) * Math.PI + Math.log((0.34 + far * 1.1) / 0.34) * 2.5 + bell() * spread, hue: i % 2 ? 'pop' : 'accent' });
  const size = () => 0.7 + next() ** 5 * 2.6;
  return {
    far: Array.from({ length: 110 }, () => ({ x: next(), y: next(), size: 0.6 + next() * 0.9, beat: next() * TAU })),
    dust: [
      ...Array.from({ length: 760 }, (_, i) => { const d = onArm(i, next() ** 0.75, 0.42); return { ...d, hue: next() < 0.45 ? 'ink' : d.hue, lift: bell() * 0.05, size: size(), beat: next() * TAU }; }),
      ...Array.from({ length: 170 }, () => ({ r: 0.34 + next() * 1.1, angle: next() * TAU, hue: 'ink', lift: bell() * 0.07, size: size() * 0.8, beat: next() * TAU })),
    ],
    clouds: Array.from({ length: 46 }, (_, i) => ({ ...onArm(i, i / 46, 0.14), size: 0.2 + next() * 0.16 })),
  };
}

function glowSprite(color) {
  const c = h('canvas', { width: 64, height: 64 });
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `${color}ff`);
  grad.addColorStop(0.35, `${color}66`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/**
 * `hold` keeps everyone away until arrive() is called; otherwise they fly in the first time it's on screen.
 * Call update(table, party) whenever something changes.
 */
export function galaxy({ plan, meId, title, hold = false }) {
  const tone = resolveTheme(plan.themeId, plan.customTheme).dark; // a night sky, day or night
  const sky = makeSky();
  const glow = { accent: glowSprite(tone.accent), pop: glowSprite(tone.pop), candle: glowSprite('#FFC85A') };

  const canvas = h('canvas', { class: 'sky-canvas', 'aria-hidden': 'true' });
  const ctx = canvas.getContext('2d');
  const people = h('div', { class: 'sky-people' });
  const words = h('div', { class: 'sky-words', 'aria-hidden': 'true' }); // each person's button says theirs too
  const caption = h('p', { class: 'sky-caption' });
  const pause = h('button', { type: 'button', class: 'sky-pause', onclick: () => { paused = !paused; pause.textContent = paused ? 'Spin it' : 'Pause'; } }, 'Pause');
  const el = h('div', { class: 'sky-view' }, canvas, people, h('div', { class: 'sky-head' }, h('h2', { id: 'sky-title', tabindex: '-1' }, title), caption), words, pause);
  for (const [name, color] of Object.entries({ bg: tone.bg, surface: tone.surface, ink: tone.ink, muted: tone.muted, line: tone.line, accent: tone.accent, 'accent-ink': tone.accentInk, pop: tone.pop, 'pop-ink': tone.popInk })) el.style.setProperty(`--${name}`, color);

  let [W, H, R, cx, cy] = [0, 0, 0, 0, 0];
  let [tilt, flat] = [0.5, 0.87]; // how far we look down on it: 0 is edge-on, 1 is from above
  let small = 1; // faces shrink a little at a crowded table
  let [seats, taken] = [plan.capacity, 0];
  let notes = [];
  let stars = []; // { id, name, el, angle, r, toAngle, toR, born, x, y, s }
  const bubbles = new Map(); // id -> { el, box, w, h, x, y, below, shyUntil }
  let [spin, speed, clock, last, raf] = [0.6, SPEED, 0, 0, 0];
  let [paused, visible, calm] = [false, false, false];
  let launched = false;
  let held = hold;
  let drag = null;
  let pinned = null; // { id, until }
  let [turn, turnAt] = [0, 0];

  // ---------- where things are ----------

  /** A spot on the tilted disc (r 1 is the rim), as seen from here. z above 0 is closer to us. */
  function project(r, angle, lift = 0) {
    const [x, z] = [r * Math.cos(angle), r * Math.sin(angle)];
    const s = CAMERA / (CAMERA - z * flat);
    const [px, py] = [x * s * R, (z * tilt - lift * flat) * s * R];
    return { x: cx + px * COS - py * SIN, y: cy + px * SIN + py * COS, s, z };
  }

  /** Everyone on one gentle spiral, the host closest to the table. */
  function spot(i, n) {
    const perLap = Math.min(n, 9);
    return { angle: (i / perLap) * TAU + Math.floor(i / perLap) * 0.35, r: (n > 9 ? 0.66 : 0.7) + (n > 9 ? 0.36 : 0.28) * (n > 1 ? i / (n - 1) : 0.5) };
  }

  function starAt(star, now, back = 0) {
    const k = star.born === null ? 0 : clamp((now - star.born) / TRIP - back, 0, 1);
    const left = 1 - ease(k);
    return { k, ...project(star.r + left * 1.7, star.angle + spin + left * 2.7, 0.07 + left * 0.35) };
  }

  // ---------- drawing ----------

  function drawTable() {
    const a = 0.37 * R;
    const b = a * tilt;
    const deep = 0.085 * R;
    const chairs = Math.min(24, seats);
    const chair = (near) => {
      for (let i = 0; i < chairs; i++) {
        const c = project(0.51, (i / chairs) * TAU + spin);
        if ((c.z > 0) !== near) continue;
        const size = Math.min(0.048, 0.7 / chairs) * R * c.s;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, size, size * 0.8, 0, 0, TAU);
        ctx.globalAlpha = i < taken ? 1 : 0.4;
        ctx.fillStyle = ctx.strokeStyle = tone.ink;
        ctx.lineWidth = 1.2;
        if (i < taken) ctx.fill();
        else ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const oval = (y, k, color) => { ctx.beginPath(); ctx.ellipse(0, y, a * k, b * k, 0, 0, TAU); ctx.fillStyle = color; ctx.fill(); };
    chair(false);
    ctx.save();
    ctx.translate(cx, cy - deep * 0.6);
    ctx.rotate(ROLL);
    // The Kabu table, tipped back.
    oval(deep, 1, '#8E2414');
    ctx.fillRect(-a, 0, a * 2, deep);
    const top = ctx.createLinearGradient(0, -b, 0, b);
    top.addColorStop(0, '#C2341C');
    top.addColorStop(1, '#E9573A');
    oval(0, 1, top);
    ctx.beginPath();
    ctx.ellipse(0, 0, a * 0.8, b * 0.8, 0, 0, TAU);
    ctx.strokeStyle = '#FFF3E4';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = Math.max(1, a * 0.03);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const plates = Array.from({ length: 5 }, (_, i) => (i / 5) * TAU - spin * 1.6).sort((p, q) => Math.sin(p) - Math.sin(q));
    for (const p of plates) {
      const [x, y] = [Math.cos(p) * a * 0.53, Math.sin(p) * b * 0.53];
      for (const [dy, k, color] of [[a * 0.035, 0.155, '#8E2414'], [0, 0.155, '#FFD966'], [0, 0.085, '#F3C23C']]) { ctx.beginPath(); ctx.ellipse(x, y + dy, a * k, b * k, 0, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
    }
    // One candle.
    const tall = a * 0.36;
    ctx.fillStyle = '#FFF3E4';
    ctx.fillRect(-a * 0.045, -tall, a * 0.09, tall);
    const flick = 1 + Math.sin(clock * 9) * 0.06 + Math.sin(clock * 23) * 0.04;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * flick;
    ctx.drawImage(glow.candle, -a * 1.1 * flick, -tall - a * 1.1 * flick, a * 2.2 * flick, a * 2.2 * flick);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.ellipse(0, -tall - a * 0.1 * flick, a * 0.055, a * 0.12 * flick, 0, 0, TAU);
    ctx.fillStyle = '#FFE9A8';
    ctx.fill();
    ctx.restore();
    chair(true);
  }

  function drawSky(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = tone.ink;
    for (const f of sky.far) {
      ctx.globalAlpha = 0.22 + 0.2 * Math.sin(clock * 0.9 + f.beat);
      ctx.fillRect(f.x * W, f.y * H, f.size, f.size);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34;
    ctx.drawImage(glow.candle, cx - R * 0.95, cy - R * 0.62, R * 1.9, R * 1.24);
    ctx.globalAlpha = 0.2;
    for (const c of sky.clouds) {
      const p = project(c.r, c.angle + spin);
      const size = c.size * R * p.s;
      ctx.drawImage(glow[c.hue], p.x - size, p.y - size * 0.7, size * 2, size * 1.4);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const d of sky.dust) {
      const p = project(d.r, d.angle + spin, d.lift);
      const size = d.size * p.s;
      ctx.globalAlpha = clamp((0.66 + 0.3 * Math.sin(clock * 1.4 + d.beat)) * (0.8 + p.z * 0.25) * (1.25 - d.r * 0.45), 0.08, 1);
      ctx.fillStyle = tone[d.hue];
      if (size < 1.7) ctx.fillRect(p.x, p.y, size, size);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, size * 0.6, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    drawTable();
    // Comet tails for whoever is on their way.
    ctx.globalCompositeOperation = 'lighter';
    for (const star of stars) {
      if (star.born === null || now < star.born || now > star.born + TRIP * 1.25) continue;
      for (let i = 1; i < 46; i++) {
        const t = starAt(star, now, i * 0.005);
        const size = (1 - i / 46) * 18 * t.s;
        ctx.globalAlpha = 0.24 * (1 - i / 46) * clamp((star.born + TRIP * 1.25 - now) / 500, 0, 1);
        ctx.drawImage(star.id === meId ? glow.accent : glow.pop, t.x - size, t.y - size, size * 2, size * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawPeople(now, dt) {
    const soon = still.matches ? 1 : Math.min(1, dt * 2.5);
    for (const star of stars) {
      star.angle += (star.toAngle - star.angle) * soon;
      star.r += (star.toR - star.r) * soon;
      const p = starAt(star, now);
      Object.assign(star, { x: p.x, y: p.y, s: p.s, z: p.z, here: p.k >= 1 });
      star.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${(p.s * small).toFixed(3)})`;
      star.el.style.zIndex = String(100 + Math.round(p.z * 50));
      star.el.style.opacity = String(Math.min(1, p.k * 2.5) * clamp(0.95 + p.z * 0.1, 0.86, 1));
      star.el.style.visibility = p.k > 0 ? 'visible' : 'hidden';
      if (p.k >= 1 && !star.landed) {
        star.landed = true;
        star.el.classList.add('is-landed');
      }
    }
  }

  // ---------- what people said ----------

  /** The newest always shows; the rest take turns. Whoever was just tapped goes first. */
  function speaking(now) {
    if (pinned && (now > pinned.until || !stars.some((s) => s.id === pinned.id))) pinned = null;
    if (now - turnAt > TURN && !paused) [turn, turnAt] = [turn + 1, now];
    const here = notes.filter((n) => stars.some((s) => s.id === n.guestId && s.here));
    const [newest, ...rest] = here;
    const room = W < 520 ? 3 : 4;
    const from = rest.length ? turn % rest.length : 0;
    const ids = [pinned?.id, newest?.guestId, ...rest.slice(from), ...rest.slice(0, from)].map((x) => x?.guestId ?? x).filter(Boolean);
    return [...new Set(ids)].slice(0, room);
  }

  function bubbleFor(id) {
    const note = notes.find((n) => n.guestId === id);
    const star = stars.find((s) => s.id === id);
    const text = note?.text ?? (id === meId ? "That's you! Say something below." : 'No words yet. Mysterious.');
    const key = `${star.name}|${text}|${note?.size ?? ''}|${pinned?.id === id}`;
    const old = bubbles.get(id);
    if (old?.key === key) return;
    const box = h('div', { class: 'bubble-in' }, h('b', {}, id === meId ? 'You' : star.name), h('span', {}, text), note && pinned?.id === id && h('small', {}, ago(note.at, Date.now())));
    const bubble = h('div', { class: `bubble size-${note?.size ?? 2}${note ? '' : ' is-quiet'}` }, box);
    old?.el.remove();
    words.append(bubble);
    bubbles.set(id, { el: bubble, key, w: bubble.offsetWidth, h: bubble.offsetHeight, x: old?.x ?? null, y: old?.y ?? null, below: false, shyUntil: 0 });
    if (!still.matches && old?.text !== text) box.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    bubbles.get(id).text = text;
  }

  function hush(id) {
    const b = bubbles.get(id);
    if (!b) return;
    bubbles.delete(id);
    if (still.matches) b.el.remove();
    else b.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.then(() => b.el.remove());
  }

  function drawWords(now, dt) {
    const ids = speaking(now);
    for (const id of bubbles.keys()) if (!ids.includes(id)) hush(id);
    ids.forEach(bubbleFor);
    const placed = [];
    for (const id of ids) {
      const b = bubbles.get(id);
      const s = stars.find((x) => x.id === id);
      if (!b || !s) continue;
      const gap = 25 * s.s * small + 9;
      const roof = 70;
      const above = s.y - gap - b.h;
      // Always away from the table.
      const x = clamp(s.x - b.w / 2, 10, Math.max(10, W - b.w - 10));
      const spotY = (below) => clamp(below ? s.y + gap : above, roof, H - b.h - 10);
      const clash = (yy) => placed.some((o) => x < o.x + o.w + 6 && x + b.w + 6 > o.x && yy < o.y + o.h + 6 && yy + b.h + 6 > o.y);
      b.below = above < roof - 16 || s.z > (b.below ? -0.1 : 0.1);
      if (Math.abs(s.z) < 0.35 && clash(spotY(b.below)) && (b.below ? above >= roof - 16 : true) && !clash(spotY(!b.below))) b.below = !b.below;
      const y = spotY(b.below);
      const follow = b.x === null || still.matches ? 1 : Math.min(1, dt * 9);
      b.x = b.x === null ? x : b.x + (x - b.x) * follow;
      b.y = b.y === null ? y : b.y + (y - b.y) * follow;
      const hits = placed.some((o) => b.x < o.x + o.w + 6 && b.x + b.w + 6 > o.x && b.y < o.y + o.h + 6 && b.y + b.h + 6 > o.y);
      if (hits) b.shyUntil = now + 700;
      const shy = hits || now < b.shyUntil;
      b.el.classList.toggle('is-shy', shy);
      b.el.classList.toggle('is-below', b.below);
      b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`;
      b.el.style.zIndex = String(50 - placed.length);
      b.el.style.setProperty('--tail', `${clamp(s.x - b.x, 20, b.w - 20).toFixed(1)}px`);
      if (!shy) placed.push(b);
    }
  }

  // ---------- the clock ----------

  function paint(now, dt) {
    if (!R) return;
    drawSky(now);
    drawPeople(now, dt);
    drawWords(now, dt);
  }
  /** One picture, for people who prefer less motion. */
  const once = () => { if (still.matches) paint(performance.now(), 1); };

  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!drag?.moved) {
      speed += ((paused ? 0 : calm ? SPEED * 0.15 : SPEED) - speed) * Math.min(1, dt * 1.5);
      spin += speed * dt;
    }
    if (!paused) clock += dt;
    paint(now, dt);
    raf = requestAnimationFrame(frame);
  }
  function run() {
    cancelAnimationFrame(raf);
    pause.hidden = still.matches;
    if (!visible) return;
    if (still.matches) return once();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  /** Everyone takes off, one after another. You come in last. */
  function arrive() {
    held = false;
    if (launched) return;
    launched = true;
    const now = performance.now();
    const order = [...stars].sort((a, b) => Number(a.id === meId) - Number(b.id === meId));
    order.forEach((s, i) => { s.born = still.matches ? -TRIP : now + i * Math.min(190, 1500 / order.length) + (s.id === meId && i ? 350 : 0); });
    once();
  }

  function update(table, party) {
    const all = faces(table, party, meId); // names the host is keeping secret never get here
    const mine = all.findIndex((x) => x.id === meId);
    const list = mine >= MOST ? [...all.slice(0, MOST - 1), all[mine]] : all.slice(0, MOST);
    const was = notes[0];
    notes = tableNotes(table, party, meId);
    // Someone just spoke: they go first.
    if (launched && notes[0] && (notes[0].guestId !== was?.guestId || notes[0].text !== was?.text) && notes[0].at > (was?.at ?? 0)) pinned = { id: notes[0].guestId, until: performance.now() + PIN };
    small = Math.min(MOST, all.length) > 10 ? 0.84 : 1;
    [seats, taken] = [table.plan.capacity, all.length];
    const left = seats - taken;
    caption.textContent = left > 0 ? `${taken} at the table, ${left} ${left === 1 ? 'chair' : 'chairs'} to go` : `Full house. All ${taken} of us.`;
    if (all.some((x) => x.hidden)) caption.textContent += `${left > 0 ? '.' : ''} Who? ${plan.hostName}'s not telling.`;
    for (const s of stars) if (!list.some((x) => x.id === s.id)) { s.el.remove(); hush(s.id); }
    const short = list.map((x) => initials(x.name));
    stars = list.map((x, i) => {
      const at = spot(i, list.length);
      let s = stars.find((y) => y.id === x.id);
      if (!s) {
        const button = h('button', { type: 'button', class: `star${x.id === meId ? ' is-me' : x.id === HOST_ID ? ' is-host' : ''}`, onclick: () => { pinned = { id: x.id, until: performance.now() + PIN }; if (still.matches) { once(); setTimeout(once, PIN + 50); } } }, h('span', {}));
        s = { id: x.id, el: button, angle: at.angle, r: at.r, born: launched ? (still.matches ? -TRIP : performance.now()) : null, x: 0, y: 0, s: 1 };
      }
      const note = notes.find((n) => n.guestId === x.id);
      const twin = short.filter((y) => y === short[i]).length > 1;
      const veil = masked(party, x.id) && (x.hidden || meId === HOST_ID || x.id === meId);
      // Ta-da.
      if (s.veil !== undefined && s.veil !== veil && launched && !still.matches) s.el.firstChild.animate([{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(540deg) scale(1.5)', offset: 0.6 }, { transform: 'rotateY(720deg) scale(1)' }], { duration: 1100, delay: i * 110, easing: 'cubic-bezier(.3,.7,.2,1)' });
      Object.assign(s, { name: x.name, toAngle: at.angle, toR: at.r, veil });
      s.el.classList.toggle('is-veiled', veil);
      s.el.firstChild.textContent = x.hidden ? '?' : twin && short[i].length === 1 ? [...x.name].slice(0, 2).join('') : short[i];
      s.el.setAttribute('aria-label', `${x.name}${x.id === meId ? ', you' : x.id === HOST_ID ? ', the host' : ''}${veil && !x.hidden ? `, hidden from ${x.id === meId ? 'the others' : 'other guests'}` : ''}. ${note ? `Said ${ago(note.at, Date.now())}: ${note.text}` : 'No words yet.'}`);
      if (!s.el.isConnected) people.append(s.el);
      return s;
    });
    once();
  }

  // ---------- give it a spin ----------

  el.addEventListener('pointerdown', (ev) => {
    if (ev.button || ev.target.closest('.sky-pause')) return;
    drag = { id: ev.pointerId, x: ev.clientX, at: ev.timeStamp, start: ev.clientX, moved: false };
  });
  el.addEventListener('pointermove', (ev) => {
    if (drag?.id !== ev.pointerId) return;
    if (!drag.moved) {
      if (Math.abs(ev.clientX - drag.start) < 7) return;
      drag.moved = true;
      el.setPointerCapture(ev.pointerId); // so letting go isn't a tap on whoever is under the finger
      el.classList.add('is-dragging');
    }
    const by = -(ev.clientX - drag.x) / (R * 0.9);
    const dt = Math.max(0.008, (ev.timeStamp - drag.at) / 1000);
    spin += by;
    speed = clamp(speed * 0.6 + (by / dt) * 0.4, -7, 7);
    Object.assign(drag, { x: ev.clientX, at: ev.timeStamp });
    once();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    el.addEventListener(type, (ev) => {
      if (drag?.id !== ev.pointerId) return;
      if (drag.moved && ev.timeStamp - drag.at > 120) speed = 0; // held still before letting go
      drag = null;
      el.classList.remove('is-dragging');
    });
  }
  people.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'mouse' && ev.target.closest('.star')) calm = true; });
  people.addEventListener('pointerout', () => { calm = people.querySelector(':focus-visible') !== null; });
  people.addEventListener('focusin', (ev) => { calm = ev.target.matches(':focus-visible'); });
  people.addEventListener('focusout', () => { calm = false; });

  new ResizeObserver(() => {
    [W, H] = [el.clientWidth, el.clientHeight];
    if (!W) return;
    const sharp = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * sharp;
    canvas.height = H * sharp;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    R = Math.min(W / 2 - 34, (H - 120) / 1.25);
    [cx, cy] = [W / 2, H * 0.52];
    // As much from above as fits, leaving room for words over the far side.
    tilt = clamp((cy - 164) / (0.8 * R), 0.42, 0.74);
    flat = Math.sqrt(1 - tilt * tilt);
    if (!raf || still.matches) paint(performance.now(), 0);
  }).observe(el);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (entry.intersectionRatio >= 0.3 && !held) arrive();
    run();
  }, { threshold: [0, 0.3] }).observe(el);
  still.addEventListener('change', () => { if (still.matches) stars.forEach((s) => { if (s.born !== null) s.born = -TRIP; }); run(); });

  return { el, update, arrive };
}
