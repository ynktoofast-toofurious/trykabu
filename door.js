// On the "Coming soon" page for unknown addresses. Only at the stage's secret link does it turn into a door that asks for the password.
// The link and the password together make the key to the scrambled pages. The key is kept on this phone; the password isn't.
const link = /^\/([a-z2-9]{32})(\/|$)/.exec(location.pathname);
if (link && !link[2]) location.replace(`/${link[1]}/${location.hash}`);
else if (link) knock(link[1]).catch(() => {});

async function knock(secret) {
  if (!('serviceWorker' in navigator) || !globalThis.crypto?.subtle || !globalThis.caches) return say('Open this in Safari or Chrome.');
  const text = new TextEncoder();
  const bytes = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
  const { door, check } = await (await fetch(`/data.json?t=${Date.now()}`, { cache: 'no-store' })).json();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(`door:${secret}`)));
  if (door !== [...hash].map((b) => b.toString(16).padStart(2, '0')).join('')) return; // some other address

  const fits = async (raw) => {
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(check).subarray(0, 12) }, key, bytes(check).subarray(12)).then(() => true, () => false);
  };
  const ring = await caches.open('door');
  const saved = await ring.match(`/${secret}/key`);
  if (saved && await fits(await saved.arrayBuffer()) && await enter(secret)) return;

  // The door.
  const label = make('label', { for: 'password' }, 'Password');
  const input = make('input', { id: 'password', type: 'password', required: '', autocomplete: 'current-password', 'aria-describedby': 'says' });
  const button = make('button', {}, 'Come in');
  const says = make('p', { id: 'says', role: 'status' }, '');
  const form = make('form', {}, label, input, button, says);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    button.disabled = true;
    says.textContent = 'One second…';
    const typed = await crypto.subtle.importKey('raw', text.encode(input.value.trim().normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(secret), iterations: 600000 }, typed, 256);
    if (await fits(raw)) {
      await ring.put(`/${secret}/key`, new Response(raw));
      sessionStorage.removeItem('opened');
      if (!await enter(secret)) says.textContent = 'Almost there. Reload the page.';
    } else {
      says.textContent = "That's not it. Try again.";
      input.select();
    }
    button.disabled = false;
  });
  say('Who is it?');
  document.querySelector('main').append(form);
  input.focus();
}

/** Start sw.js, which unlocks the pages, then load the page again: now it comes from there. False if that was just tried, so it can't go in circles. */
async function enter(secret) {
  if (Date.now() - Number(sessionStorage.getItem('opened')) < 10_000) return false;
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: `/${secret}/` });
  const worker = reg.installing ?? reg.waiting;
  if (worker) await new Promise((ok) => {
    const look = () => { if (['activated', 'redundant'].includes(worker.state)) ok(); };
    worker.addEventListener('statechange', look);
    look();
  });
  sessionStorage.setItem('opened', String(Date.now()));
  location.reload();
  return true;
}

function say(words) { document.querySelector('h1').textContent = words; }
function make(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
