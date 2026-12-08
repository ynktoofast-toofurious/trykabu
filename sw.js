// The stage, on the phones of people who have its link and its password. door.js made the key from the two; it unlocks the scrambled pages in data-*.bin.
// Without a key that fits, this steps aside and the visitor gets the door again.
const home = new URL(self.registration.scope).pathname; // "/<secret>/"
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json' };
let checked = 0;

const myKey = async () => (await (await caches.open('door')).match(`${home}key`))?.arrayBuffer();
const copies = async () => (await caches.keys()).filter((n) => n.startsWith('stage-'));

/** Fetch the latest version, unlock it and keep it on this device. If the password has changed, forget everything instead. */
async function update() {
  const raw = await myKey();
  if (!raw) return forget();
  const res = await fetch(`/data.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
  const { id, check } = await res.json();
  if (!res.ok || !/^[0-9a-f]{16}$/.test(id)) throw new Error('No stage');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const unlock = (b) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12));
  const fits = await unlock(Uint8Array.from(check.match(/../g), (x) => parseInt(x, 16))).then(() => true, () => false);
  if (!fits) return forget();
  const name = `stage-${id}`;
  if (await caches.has(name)) return;
  const pages = await fetch(`/data-${id}.bin`);
  if (!pages.ok) throw new Error('No stage');
  const open = new Uint8Array(await unlock(new Uint8Array(await pages.arrayBuffer())));
  // Four bytes: how long the list is. The list: [name, length] of each file. Then the files.
  let at = 4 + new DataView(open.buffer).getUint32(0);
  const list = JSON.parse(new TextDecoder().decode(open.subarray(4, at)));
  const cache = await caches.open(`${name}-new`);
  for (const [path, length] of list) {
    await cache.put(home + path, file(open.slice(at, at + length), path));
    at += length;
  }
  // All there: make it the one in use, and drop the others.
  const ready = await caches.open(name);
  for (const req of await cache.keys()) await ready.put(req, await cache.match(req));
  for (const old of await copies()) if (old !== name) await caches.delete(old);
}
const file = (body, path) => new Response(body, { headers: { 'content-type': TYPES[path.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'no-store' } });

async function forget() {
  await (await caches.open('door')).delete(`${home}key`);
  for (const name of await copies()) await caches.delete(name);
}

async function find(path) {
  for (const name of await caches.keys()) {
    if (!/^stage-[0-9a-f]{16}$/.test(name)) continue;
    const hit = await (await caches.open(name)).match(path);
    if (hit) return hit;
  }
  return null;
}

async function answer(request) {
  if (!await myKey()) return fetch(request);
  const { origin, pathname, search } = new URL(request.url);
  const visit = request.mode === 'navigate';
  const empty = !(await find(`${home}index.html`)); // the phone may have cleared its copy
  if (empty || (visit && Date.now() - checked > 30_000)) {
    checked = Date.now();
    await update().catch(() => {}); // offline, or between versions: what's here will do
  }
  const hit = await find(pathname.endsWith('/') ? `${pathname}index.html` : pathname);
  if (hit) return hit;
  if (visit && await find(`${pathname}/index.html`)) return Response.redirect(`${origin}${pathname}/${search}`, 302);
  if (visit && await find(`${home}index.html`)) return Response.redirect(`${origin}${home}`, 302);
  return fetch(request);
}

self.addEventListener('install', (ev) => { self.skipWaiting(); ev.waitUntil(update().catch(() => {})); });
self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method === 'GET' && url.origin === location.origin && url.pathname.startsWith(home)) ev.respondWith(answer(ev.request));
});
