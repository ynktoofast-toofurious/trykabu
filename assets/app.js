// Kabu progressive enhancement. Every flow works without this file; it only makes things nicer.
// Rules: no innerHTML, no eval, no third-party code. DOM is changed with textContent/attributes only.

const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
// The GitHub Pages edition has no server: scripts in src/web/static/ answer instead of fetches and form posts.
const isStatic = document.documentElement.hasAttribute('data-static');
const local = globalThis.kabuStatic ?? null;
const siteRoot = new URL('../', import.meta.url).pathname;

// 1. Appearance: switch instantly, persist in the background.
document.querySelectorAll('[data-mode-form]').forEach((form) => {
  if (isStatic) {
    const now = document.documentElement.getAttribute('data-mode');
    form.querySelectorAll('button[name="mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b.value === now)));
  }
  form.addEventListener('click', async (ev) => {
    const btn = ev.target instanceof Element ? ev.target.closest('button[name="mode"]') : null;
    if (!btn) return;
    ev.preventDefault();
    const mode = btn.getAttribute('value');
    document.documentElement.setAttribute('data-mode', mode);
    form.querySelectorAll('button[name="mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    if (isStatic) {
      try { localStorage.setItem('kabu.mode', mode); } catch { /* storage is blocked: it lasts for this page */ }
      return;
    }
    const body = new URLSearchParams({ _csrf: csrf, mode });
    try {
      await fetch('/prefs/mode', { method: 'POST', body, headers: { 'x-requested-with': 'kabu' }, credentials: 'same-origin' });
    } catch { /* the visual change already happened; the cookie will sync next time */ }
  });
});

// 2. Copy buttons (hidden until JS is available).
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    const label = btn.textContent;
    try {
      await navigator.clipboard.writeText(btn.getAttribute('data-copy') ?? '');
      btn.textContent = 'Copied';
    } catch {
      btn.textContent = 'Press and hold to copy';
    }
    setTimeout(() => { btn.textContent = label; }, 1800);
  });
});
document.querySelectorAll('[data-select-all]').forEach((input) => input.addEventListener('focus', () => input.select()));

// 3. Default the event timezone to the host's device.
document.querySelectorAll('[data-tz]').forEach((input) => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) input.value = tz;
  } catch { /* keep server default */ }
});

// 4. Theme picker: live preview + surprise me.
document.querySelectorAll('[data-theme-picker]').forEach((picker) => {
  const link = document.getElementById('theme-css');
  const form = picker.closest('form');
  const surprise = picker.querySelector('[data-surprise]');
  const fontsAndPatterns = { brand: 'brand', grotesk: 'grotesk', serif: 'serif', mono: 'mono', rounded: 'rounded' };

  const apply = () => {
    if (!form || !link) return;
    const chosen = form.querySelector('input[name="themeId"]:checked');
    if (!chosen) return;
    const id = chosen.value;
    if (id === 'custom') {
      const accent = form.querySelector('input[name="accent"]').value.replace('#', '');
      const pop = form.querySelector('input[name="pop"]').value.replace('#', '');
      const font = form.querySelector('select[name="font"]').value;
      const pattern = form.querySelector('select[name="pattern"]').value;
      if (!(font in fontsAndPatterns)) return;
      if (local) local.previewTheme({ accent: `#${accent}`.toUpperCase(), pop: `#${pop}`.toUpperCase(), font, pattern });
      else link.setAttribute('href', `/themes/preview.css?accent=${encodeURIComponent(accent)}&pop=${encodeURIComponent(pop)}&font=${encodeURIComponent(font)}&pattern=${encodeURIComponent(pattern)}`);
      document.body.setAttribute('data-pattern', pattern);
    } else {
      local?.previewTheme(null);
      link.setAttribute('href', `${siteRoot}themes/t/${encodeURIComponent(id)}.css`);
      document.body.setAttribute('data-pattern', chosen.closest('.theme-card')?.getAttribute('data-pattern') ?? document.body.getAttribute('data-pattern') ?? 'none');
    }
  };

  picker.addEventListener('change', apply);
  if (surprise) {
    surprise.hidden = false;
    surprise.addEventListener('click', () => {
      const options = [...picker.querySelectorAll('input[name="themeId"]')].filter((i) => i.value !== 'custom' && !i.checked);
      const pick = options[Math.floor(Math.random() * options.length)];
      if (pick) {
        pick.checked = true;
        pick.focus();
        apply();
      }
    });
  }
});

// 5. Photo uploads (menu or receipt): shrink large photos, send raw bytes, follow the redirect.
async function shrink(file) {
  if (!('createImageBitmap' in window) || file.size < 1_500_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

document.querySelectorAll('[data-upload-label]').forEach((label) => {
  label.hidden = false;
  const input = label.querySelector('input[type="file"]');
  const status = label.parentElement?.querySelector('[data-upload-status]');
  input?.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (status) status.textContent = 'Reading it…';
    label.setAttribute('aria-busy', 'true');
    try {
      const body = await shrink(file);
      const res = await fetch(input.getAttribute('data-upload'), {
        method: 'POST',
        body,
        credentials: 'same-origin',
        headers: { 'content-type': body.type || 'image/jpeg', 'x-csrf-token': csrf, 'x-requested-with': 'kabu', accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.redirect === 'string' && data.redirect.startsWith('/')) {
        window.location.assign(data.redirect);
        return;
      }
      if (status) status.textContent = typeof data.error === 'string' ? data.error : 'That did not work. Try again.';
    } catch {
      if (status) status.textContent = 'No connection. Try again.';
    } finally {
      label.removeAttribute('aria-busy');
      input.value = '';
    }
  });
});

// 6. Landing: desktop story cards slide in from their side; phones get a deck of cards that stack as you scroll.
//    At the end the pinned table, wordmark and button shrink into a header and the menu panel bursts open.
{
  const beats = [...document.querySelectorAll('.beat')];
  if (beats.length) {
    if (!('IntersectionObserver' in window)) {
      beats.forEach((b) => b.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      }, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
      beats.forEach((b) => io.observe(b));
    }
  }

  const grid = document.querySelector('[data-landing]');
  const stage = grid?.querySelector('[data-stage]');
  const panel = grid?.querySelector('[data-end-panel]');
  if (grid && stage && panel) {
    const bar = stage.querySelector('.stage-bar');
    const logo = stage.querySelector('.table-logo');
    const word = stage.querySelector('.landing-word');
    const cta = stage.querySelector('.landing-cta');
    const cards = beats.map((b) => b.querySelector('.beat-card'));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const phone = window.matchMedia('(max-width: 999px)');
    const clamp = (n) => Math.min(1, Math.max(0, n));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let deckTop = 0;
    let dockFrom = 0;
    let dockTo = 0;
    let moves = [];
    let open = false;
    let queued = false;
    const cue = grid.querySelector('[data-cue]');
    // What is on screen now; each frame it glides a share of the way to where the scroll says it should be.
    const shown = { end: 0, cards: cards.map(() => ({ a: 1, d: 0, p: 0 })) };
    let primed = false;

    // Where each pinned piece sits now, and where it lands in the header. offset* ignore transforms, so this is safe mid-animation.
    const measure = () => {
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const pad = phone.matches ? 16 : 32;
      const midY = (bar?.offsetHeight ?? 64) - 32;
      const s = stage.getBoundingClientRect();
      const box = (el) => ({ x: s.left + el.offsetLeft, y: s.top + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
      const lb = box(logo);
      const wb = box(word);
      const cb = box(cta);
      const logoScale = 36 / lb.w;
      const wordScale = 26 / parseFloat(getComputedStyle(word).fontSize);
      moves = [
        { el: logo, scale: logoScale, x: pad + 18 - (lb.x + lb.w / 2), y: midY - (lb.y + lb.h / 2) },
        { el: word, scale: wordScale, x: pad + 46 + (wb.w * wordScale) / 2 - (wb.x + wb.w / 2), y: midY - (wb.y + wb.h / 2) },
        { el: cta, scale: 1, x: vw - pad - cb.w / 2 - (cb.x + cb.w / 2), y: midY - (cb.y + cb.h / 2) },
      ];
      dockFrom = vh * 1.4;
      dockTo = Math.max(cb.y + cb.h + 24, vh * 0.42);
      if (phone.matches) {
        deckTop = stage.offsetHeight + 8;
        grid.style.setProperty('--deck-top', `${deckTop}px`);
      } else {
        grid.style.removeProperty('--deck-top');
      }
      if (!phone.matches || reduce.matches) cards.forEach((c) => ['--a', '--d', '--p'].forEach((v) => c.style.removeProperty(v)));
      const p = panel.getBoundingClientRect();
      panel.style.setProperty('--burst', ((2.08 * Math.hypot(Math.max(44, p.width - 44), p.height)) / 160).toFixed(2));
      frame();
    };

    function frame() {
      queued = false;
      const vh = window.innerHeight;
      const still = reduce.matches;
      const k = still || !primed ? 1 : 0.1;
      primed = true;
      let settled = true;
      const glide = (from, to) => {
        const next = from + (to - from) * k;
        if (Math.abs(to - next) < 0.001) return to;
        settled = false;
        return next;
      };
      // Read everything first, then write, so the browser lays out once per frame.
      const tops = phone.matches && !still ? beats.map((b) => b.getBoundingClientRect().top) : null;
      const panelTop = panel.getBoundingClientRect().top;
      cue?.classList.toggle('is-gone', window.scrollY > 40);

      if (tops) {
        const arrive = tops.map((t) => clamp((vh - t) / Math.max(1, vh - deckTop)));
        let above = 0;
        for (let i = cards.length - 1; i >= 0; i--) {
          const s = shown.cards[i];
          s.a = glide(s.a, arrive[i]);
          s.d = glide(s.d, Math.min(above, 4));
          s.p = glide(s.p, Math.min(above, 1));
          cards[i].style.setProperty('--a', s.a.toFixed(3));
          cards[i].style.setProperty('--d', s.d.toFixed(3));
          cards[i].style.setProperty('--p', s.p.toFixed(3));
          above += arrive[i];
        }
      }

      const raw = clamp((dockFrom - panelTop) / Math.max(1, dockFrom - dockTo));
      const end = (shown.end = still ? (raw >= 0.5 ? 1 : 0) : glide(shown.end, ease(raw)));
      grid.style.setProperty('--end', end.toFixed(3));
      stage.classList.toggle('is-docking', end > 0);
      for (const m of moves) {
        m.el.style.translate = end ? `${(m.x * end).toFixed(1)}px ${(m.y * end).toFixed(1)}px` : '';
        m.el.style.scale = end ? (1 + (m.scale - 1) * end).toFixed(4) : '';
      }

      if (!open && panelTop < vh * 0.92) open = true;
      else if (open && panelTop > vh * 1.02) open = false;
      panel.classList.toggle('is-open', open);
      if (!settled) queue();
    }

    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(frame);
      }
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', () => requestAnimationFrame(measure));
    phone.addEventListener('change', measure);
    reduce.addEventListener('change', measure);
    document.fonts?.ready.then(measure);
    measure();

    // Placeholder links: say "Soon" instead of jumping to the top.
    panel.querySelectorAll('[data-soon]').forEach((a) => {
      let timer = 0;
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        a.classList.add('is-soon');
        clearTimeout(timer);
        timer = setTimeout(() => a.classList.remove('is-soon'), 1600);
      });
    });
  }
}

// 7. Plan it: one question at a time. Without this script the page is a plain short form that still works.
document.querySelectorAll('[data-wizard]').forEach((form) => {
  const steps = [...form.querySelectorAll('[data-step]')];
  const nav = form.querySelector('[data-wiz-nav]');
  const back = form.querySelector('[data-wiz-back]');
  const next = form.querySelector('[data-wiz-next]');
  const errBox = form.querySelector('[data-wiz-error]');
  const progress = form.querySelector('[data-wiz-progress]');
  const countEl = form.querySelector('[data-wiz-count]');
  const nameEl = form.querySelector('[data-wiz-name]');
  const summary = form.querySelector('[data-wiz-summary]');
  const submitBtn = form.querySelector('button[type="submit"]');
  if (!steps.length || !nav || !back || !next || !errBox || !progress || !countEl || !nameEl || !summary || !submitBtn) return;

  const logo = progress.querySelector('.table-logo');
  const seats = [...(logo?.querySelectorAll('.tl-seat') ?? [])];
  const last = steps.length - 1;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MESSAGES = {
    occasion: 'Pick the kind of get-together.', title: 'Give it a name.', hostName: 'What should we call the host?', date: 'Pick a date.', time: 'Pick a time.',
    venueName: 'Where is the table?', venueCity: 'Which city? It sets the tax.', venueState: 'Pick the state, or "Outside the US".', venueZip: 'ZIP code should look like 60607.',
    capacity: 'Choose between 2 and 60 seats.', billing: 'Pick one: split the bill, or just the invite.', tax: 'Tax should be a percent like 8.875, or leave it empty.', tip: 'Add the tip. Zero is fine.',
  };
  const PERCENT = /^\d{1,3}(\.\d{1,3})?%?$/;
  const ZIP = /^\d{5}(-\d{4})?$/;
  const input = (name) => form.querySelector(`[name="${name}"]`);
  const checked = (name) => form.querySelector(`input[name="${name}"]:checked`);
  const val = (name) => {
    const el = checked(name) ?? input(name);
    if (!el || (el.type === 'radio' && !el.checked)) return '';
    return el.value.trim();
  };
  const occasionKey = () => val('occasion') || 'dinner';
  let index = 0;

  // Steps can depend on an answer: data-when="billing:split" only shows when Kabu handles the bill.
  const isShown = (step) => {
    const rule = step.dataset.when;
    if (!rule) return true;
    const [name, value] = rule.split(':');
    // Until the question is answered, count the step: picking "just the invite" then shortens the list.
    return val(name) === '' || val(name) === value;
  };
  const shown = () => steps.filter(isShown);
  const nextShown = (from, dir) => {
    for (let i = from + dir; i >= 0 && i <= last; i += dir) if (isShown(steps[i])) return i;
    return from;
  };

  const firstInvalid = (step) => {
    const seen = new Set();
    for (const el of step.querySelectorAll('input[name], select[name]')) {
      if (!(el.name in MESSAGES) || seen.has(el.name)) continue;
      seen.add(el.name);
      if (el.type === 'radio') { if (!checked(el.name)) return el; continue; }
      const v = el.value.trim();
      let bad;
      if (el.name === 'tax') bad = v !== '' && !PERCENT.test(v);
      else if (el.name === 'tip') bad = !PERCENT.test(v);
      else if (el.name === 'venueZip') bad = v !== '' && !ZIP.test(v);
      else bad = !v || !el.checkValidity();
      if (bad) return el;
    }
    return null;
  };
  const clearError = () => {
    errBox.hidden = true;
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  };
  const showError = (el) => {
    errBox.textContent = el.dataset.error ?? MESSAGES[el.name] ?? 'Check this one.';
    errBox.hidden = false;
    el.setAttribute('aria-invalid', 'true');
    errBox.classList.remove('is-shaking');
    void errBox.offsetWidth;
    errBox.classList.add('is-shaking');
    el.focus();
  };

  // Quick picks: chips fill the field next to them. Some sets belong to one occasion (brunch times, brunch names).
  const dateBox = form.querySelector('[data-chips="date"]');
  if (dateBox) {
    const label = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const upcoming = (weekday, weeksLater = 0) => {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + (((weekday - d.getDay() + 7) % 7) || 7) + weeksLater * 7);
      return d;
    };
    for (const d of [upcoming(5), upcoming(6), upcoming(0), upcoming(6, 1)]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn';
      b.dataset.fill = iso(d);
      b.setAttribute('aria-pressed', 'false');
      b.textContent = label.format(d);
      dateBox.append(b);
    }
  }
  const chipBoxes = [...form.querySelectorAll('[data-chips]')];
  const syncChips = () => chipBoxes.forEach((box) => {
    box.hidden = !!box.dataset.occasion && box.dataset.occasion !== occasionKey();
    const target = input(box.dataset.chips);
    box.querySelectorAll('[data-fill]').forEach((b) => b.setAttribute('aria-pressed', String(!!target && target.value.trim() === b.dataset.fill)));
  });
  chipBoxes.forEach((box) => {
    box.addEventListener('click', (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest('[data-fill]') : null;
      const target = input(box.dataset.chips);
      if (!b || !target) return;
      target.value = b.dataset.fill;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      if (box.dataset.chips === 'title') target.focus();
    });
  });
  form.querySelectorAll('[data-bump]').forEach((b) => {
    b.hidden = false;
    b.addEventListener('click', () => {
      const el = input('capacity');
      const n = Math.max(2, Math.min(60, (parseInt(el.value, 10) || 10) + Number(b.dataset.bump)));
      el.value = String(n);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  // The occasion shapes everything after it: questions, quick picks, default time, suggested look.
  let timeTouched = form.hasAttribute('data-has-errors');
  let themeTouched = form.hasAttribute('data-has-errors');
  let settingTheme = false;
  input('time')?.addEventListener('input', () => { timeTouched = true; });
  form.addEventListener('change', (ev) => {
    if (ev.target instanceof HTMLInputElement && ev.target.name === 'themeId' && !settingTheme) themeTouched = true;
  });
  const applyOccasion = () => {
    const key = occasionKey();
    const card = checked('occasion')?.closest('.occasion-card');
    const dataKey = `q${key.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join('')}`;
    form.querySelectorAll('legend[data-q-dinner]').forEach((lg) => { if (lg.dataset[dataKey]) lg.textContent = lg.dataset[dataKey]; });
    if (card) {
      const title = input('title');
      if (title && card.dataset.placeholder) title.placeholder = card.dataset.placeholder;
      const time = input('time');
      if (time && !timeTouched && card.dataset.defaultTime) time.value = card.dataset.defaultTime;
      const theme = card.dataset.theme && form.querySelector(`input[name="themeId"][value="${CSS.escape(card.dataset.theme)}"]`);
      if (theme && !themeTouched && !theme.checked) {
        settingTheme = true;
        theme.checked = true;
        theme.dispatchEvent(new Event('change', { bubbles: true }));
        settingTheme = false;
      }
    }
    syncChips();
  };
  form.querySelectorAll('input[name="occasion"]').forEach((r) => r.addEventListener('change', applyOccasion));

  // Tax from the venue: looked up when you reach the question, and filled in unless you typed your own.
  const taxInput = input('tax');
  const taxNote = form.querySelector('[data-tax-note]');
  let taxAuto = taxInput?.value.trim() === '';
  let taxFor = '';
  taxInput?.addEventListener('input', () => { taxAuto = taxInput.value.trim() === ''; });
  const lookupTax = async () => {
    if (!taxInput || !taxNote) return;
    const city = val('venueCity');
    const state = val('venueState');
    const key = `${city}|${state}|${val('venueZip')}`;
    if (!state || key === taxFor) return;
    taxFor = key;
    taxNote.textContent = 'Looking up the tax for the venue…';
    try {
      const ask = async () => {
        if (local) return local.lookupTax({ city, state, zip: val('venueZip') });
        const res = await fetch(`/api/tax?city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&zip=${encodeURIComponent(val('venueZip'))}`, { credentials: 'same-origin', headers: { accept: 'application/json' } });
        return res.ok ? await res.json() : null;
      };
      const data = await ask();
      if (taxFor !== key || !data) return;
      taxNote.textContent = [data.label, data.note].filter(Boolean).join(' ');
      if (taxAuto && typeof data.percent === 'string') {
        taxInput.value = data.percent;
        taxInput.dataset.auto = 'true';
      }
      if (data.rate === null) taxInput.placeholder = 'Enter it';
    } catch {
      taxFor = '';
      taxNote.textContent = "Couldn't look it up. Leave it empty and we'll try when you save, or type the rate.";
    }
  };

  const fillQuips = () => steps.forEach((s) => {
    const p = s.querySelector('[data-quip]');
    if (!p) return;
    if (!p.dataset.plain) p.dataset.plain = p.textContent;
    p.textContent = val('title') ? p.dataset.quip.replace(/\{(\w+)\}/g, (_, k) => val(k)) : p.dataset.plain;
  });

  const when = () => {
    const d = new Date(`${val('date')}T${val('time') || '00:00'}`);
    if (Number.isNaN(d.getTime())) return `${val('date')} ${val('time')}`.trim();
    return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
  };
  const stepOf = (name) => steps.findIndex((s) => s.dataset.name === name);
  const renderSummary = () => {
    summary.replaceChildren();
    const vibe = checked('themeId')?.closest('.theme-card')?.querySelector('.theme-name')?.textContent ?? '';
    const kind = checked('occasion')?.closest('.occasion-card')?.querySelector('span')?.textContent ?? '';
    const state = input('venueState')?.selectedOptions?.[0]?.textContent ?? '';
    const split = val('billing') === 'split';
    const taxStep = steps.findIndex((s) => s.querySelector('[name="tip"]'));
    const rows = [
      ['Plan', [kind, val('title')].filter(Boolean).join(' · '), stepOf('The plan')], ['Host', val('hostName'), stepOf('The host')], ['When', when(), stepOf('The when')],
      ['Where', [val('venueName'), [val('venueCity'), val('venueState') === 'XX' ? state : val('venueState')].filter(Boolean).join(', ')].filter(Boolean).join(' · '), stepOf('The where')],
      ...(form.dataset.menu ? [['Menu', form.dataset.menu, stepOf('The menu')]] : []),
      ['Seats', val('capacity'), stepOf('The table')], ['Vibe', [vibe, checked('tone')?.dataset.short].filter(Boolean).join(' · '), stepOf('The vibe')],
      ['Bill', checked('billing')?.dataset.short ?? (split ? 'Kabu splits it' : 'Just the invite'), stepOf('The bill')],
      ...(split ? [['Tax and tip', `${val('tax') ? `${val('tax').replace(/%$/, '')}% tax` : 'Tax from the venue'} · ${val('tip').replace(/%$/, '')}% tip`, taxStep]] : []),
    ];
    for (const [label, value, at] of rows) {
      const li = document.createElement('li');
      const l = document.createElement('span');
      l.className = 'wiz-sum-label';
      l.textContent = label;
      const v = document.createElement('span');
      v.className = 'wiz-sum-value';
      v.textContent = value;
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn-link';
      edit.textContent = 'Change';
      edit.setAttribute('aria-label', `Change ${label.toLowerCase()}`);
      edit.addEventListener('click', () => go(at, { dir: 'back' }));
      li.append(l, v, edit);
      summary.append(li);
    }
    summary.hidden = false;
  };

  const focusStep = (step) => {
    const control = step.querySelector('[data-theme-picker]') || step === steps[last]
      ? null
      : [...step.querySelectorAll('input:not([type="hidden"]):not([type="radio"]):not([type="color"]):not([type="file"]), select')].find((el) => el.offsetParent) ?? step.querySelector('input[type="radio"]:checked');
    (control ?? step.querySelector('legend')).focus({ preventScroll: true });
  };

  function go(to, { dir, focus = true, push = true, scroll = true } = {}) {
    const from = index;
    index = Math.max(0, Math.min(last, to));
    if (!isShown(steps[index])) index = nextShown(index, index < from ? -1 : 1);
    form.dataset.dir = dir ?? (index < from ? 'back' : 'fwd');
    steps.forEach((s, i) => s.classList.toggle('is-active', i === index));
    clearError();
    fillQuips();
    syncChips();
    if (index === last) renderSummary();
    if (steps[index].querySelector('[data-tax-note]')) void lookupTax();
    const visible = shown();
    const pos = visible.indexOf(steps[index]);
    countEl.textContent = `Question ${pos + 1} of ${visible.length}`;
    nameEl.textContent = steps[index].dataset.name ?? '';
    const filled = Math.round(((pos + 1) / visible.length) * seats.length);
    seats.forEach((s, i) => s.classList.toggle('is-seated', i < filled));
    logo?.classList.toggle('is-full', index === last);
    back.hidden = pos === 0;
    next.hidden = index === last;
    next.textContent = steps[index].dataset.next ?? (nextShown(index, 1) === last ? 'Take a last look' : 'Next');
    if (push) history.pushState({ wiz: index }, '');
    if (focus) focusStep(steps[index]);
    if (scroll) {
      const top = progress.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.5) window.scrollTo({ top: window.scrollY + top - 16, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }
  const advance = () => {
    const bad = firstInvalid(steps[index]);
    if (bad) showError(bad);
    else go(nextShown(index, 1), { dir: 'fwd' });
  };

  next.addEventListener('click', advance);
  back.addEventListener('click', () => go(nextShown(index, -1), { dir: 'back' }));
  form.addEventListener('input', () => { clearError(); syncChips(); });
  form.addEventListener('change', (ev) => {
    // Answering the bill question changes how many questions are left, so the count and button update at once.
    if (ev.target instanceof HTMLInputElement && ev.target.name === 'billing') go(index, { push: false, focus: false, scroll: false });
  });
  form.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && index !== last && ev.target instanceof HTMLInputElement) {
      ev.preventDefault();
      advance();
    }
  });
  form.addEventListener('submit', (ev) => {
    if (index !== last) {
      ev.preventDefault();
      advance();
      return;
    }
    for (let i = 0; i < last; i++) {
      if (!isShown(steps[i])) continue;
      const bad = firstInvalid(steps[i]);
      if (bad) {
        ev.preventDefault();
        go(i, { dir: 'back' });
        showError(bad);
        return;
      }
    }
    if (isStatic) {
      ev.preventDefault();
      const problem = local ? local.create(new URLSearchParams(new FormData(form))) : 'The planner did not load. Reload the page and try again.';
      if (problem) {
        errBox.textContent = problem;
        errBox.hidden = false;
        return;
      }
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving your seat…';
  });
  window.addEventListener('pageshow', (ev) => {
    if (ev.persisted) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create the invite';
    }
  });
  window.addEventListener('popstate', (ev) => {
    if (ev.state && typeof ev.state.wiz === 'number') go(ev.state.wiz, { push: false });
  });

  form.classList.add('wizard');
  progress.hidden = false;
  nav.hidden = false;
  applyOccasion();
  let start = 0;
  let focus = window.matchMedia('(pointer: fine)').matches;
  if (form.hasAttribute('data-has-errors')) {
    const bad = steps.findIndex((s, i) => i < last && isShown(s) && firstInvalid(s));
    start = bad === -1 ? last : bad;
    focus = false;
  }
  history.replaceState({ wiz: start }, '');
  go(start, { push: false, focus, scroll: false });
});
