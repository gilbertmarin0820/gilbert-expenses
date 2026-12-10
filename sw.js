// ═══════════════════════════════════════════════════════════════
// Gilbert Expenses — service worker
//
// CACHE VERSION: bump this string on EVERY release you push to
// GitHub. Old caches are deleted automatically on activate, so
// returning users get a clean fresh download instead of stale files.
//
// Update strategy (v3):
//  • App shell (navigations / index.html) — NETWORK FIRST, falling
//    back to cache when offline. This means updates on GitHub Pages
//    arrive on the very next open — no more telling people to clear
//    their cache manually. Offline still works exactly as before.
//  • Everything else (icons, manifest) — cache-first with a silent
//    background refresh.
//  • A new SW installs and then WAITS. skipWaiting() runs only when the
//    page posts SKIP_WAITING (user tapped "Update ready"), followed by a
//    reload; otherwise it activates on the next cold start. clients.claim()
//    runs on activate so the new worker controls open pages right away.
// ═══════════════════════════════════════════════════════════════
const CACHE = 'gilbert-expenses-v48';

// How long a page load waits for the network before falling back to the cached
// shell. Long enough that a normal mobile connection is never cut short, short
// enough that a stalled one doesn't hold a blank screen. The request itself
// carries on in the background and still refreshes the cache.
const NAV_TIMEOUT_MS = 3000;

const APP_SHELL = [
  './',
  './index.html',
  './app-early.js?v48',
  './app.css?v48',
  './app.js?v48',
  './manifest.json',
  './favicon-32.png',
  './favicon-16.png',
  './apple-touch-icon.png',
  './fonts/fonts.css?v48',
  './fonts/DMMono-400-latin-ext.woff2',
  './fonts/DMMono-400-latin.woff2',
  './fonts/DMMono-500-latin-ext.woff2',
  './fonts/DMMono-500-latin.woff2',
  './fonts/DMSerifDisplay-400-latin-ext.woff2',
  './fonts/DMSerifDisplay-400-latin.woff2',
  './fonts/Outfit-300-latin-ext.woff2',
  './fonts/Outfit-300-latin.woff2',
];

// The app itself. If this one is missing there is nothing to install; every
// other entry is an icon or the manifest and must not be able to stop the
// install on its own.
// v43: the app is split into index.html + app-early.js + app.css + app.js;
// without any of these there is no app, so all four are required.
// The ?v48 query is bumped with CACHE on every release, so a new index.html
// never pairs with a stale cached app.js (static files are cache-first).
const APP_SHELL_REQUIRED = ['./', './index.html', './app-early.js?v48', './app.css?v48', './app.js?v48'];

// Cache writes used to be fired and forgotten:
//     caches.open(CACHE).then((cache) => cache.put(req, copy));
// That promise floats free of the event. respondWith() has already resolved
// by then, so the browser is entitled to kill the worker before the write
// lands — and on a flaky mobile connection it does. The fresh shell that was
// just downloaded never reached the cache, which quietly defeats the whole
// point of the network-first strategy above ("updates arrive on the very next
// open"). event.waitUntil() keeps the worker alive until the put finishes.
//
// v43: cachePut no longer calls event.waitUntil() itself. It was being called
// from inside a .then(), i.e. AFTER the fetch handler had returned and after
// respondWith() had settled — browsers throw InvalidStateError there, so the
// background refresh silently never ran. The fetch handler now calls
// event.waitUntil() SYNCHRONOUSLY on the whole network+write chain, and
// cachePut just does the write and returns its promise.
//
// The clone is taken synchronously here, in the same callback that receives
// the response and before it is handed to the page, so the body has not been
// consumed yet. The catch stops a full quota becoming an unhandled rejection.
function cachePut(req, res) {
  if (!res || !res.ok) return Promise.resolve();
  const copy = res.clone();
  return caches.open(CACHE)
    .then((cache) => cache.put(req, copy))
    .catch((err) => console.warn('[sw] cache put failed', req.url, err));
}

self.addEventListener('install', (event) => {
  // cache.addAll() is ALL-OR-NOTHING: one 404 (a renamed icon, a half-finished
  // deploy) rejected the whole install, so the worker never activated and the
  // app silently lost offline support entirely. Each file is added on its own
  // and an optional one is allowed to fail.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(APP_SHELL.map((url) =>
        cache.add(url).catch((err) => {
          if (APP_SHELL_REQUIRED.indexOf(url) !== -1) throw err;
          console.warn('[sw] skipped optional asset', url, err);
        })
      )))
  );
  // NOTE: skipWaiting() is deliberately NOT called here any more.
  //
  // It used to run unconditionally, which made the message listener below
  // dead code — the new worker had already taken over by the time the page
  // could ask it to, and index.html never posted SKIP_WAITING at all. The
  // page showed "reload to get the new version" for an update that had
  // silently claimed the tab mid-session, while activate() deleted the old
  // caches out from under the still-running page.
  //
  // Now the new worker waits, the page offers a tappable "Update ready"
  // bar, and SKIP_WAITING arrives only when the user accepts — followed by
  // a reload, so the code and its caches change over together. Ignoring the
  // bar is safe too: the waiting worker activates on the next cold start.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      ))
      // ── Navigation preload ───────────────────────────────────
      // The shell is network-first, so every cold open used to pay for
      // worker startup BEFORE the fetch could even begin — the request sat
      // waiting on this file to boot. With preload enabled the browser
      // fires the navigation request in parallel with starting the worker,
      // and hands us the in-flight response as event.preloadResponse. On
      // mobile that's the startup cost removed from the critical path.
      // Unsupported browsers (Safari < 16.4) just skip it; the navigate
      // branch falls back to a normal fetch.
      .then(() => (self.registration.navigationPreload
        ? self.registration.navigationPreload.enable().catch(() => {})
        : Promise.resolve()))
      .then(() => self.clients.claim())
  );
});

// Sent by index.html when the user taps the "Update ready" bar. This is the
// ONLY thing that promotes a waiting worker — see the note in install above.
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Cross-origin requests (FX-rate APIs, Supabase sync, fonts) go
  // straight to the network — never cached, never intercepted.
  if (url.origin !== self.location.origin) return;

  // ── App shell: NETWORK FIRST, WITH A DEADLINE ────────────────
  // Network-first had no timeout, so "online but useless" — a captive portal,
  // a stalled mobile connection, a hotel wifi that accepts the socket and
  // never answers — left the app on a blank screen until the browser gave up,
  // minutes later, with a perfectly good copy sitting in the cache the whole
  // time. Offline was always handled; this is the case in between. The fetch
  // is NOT abandoned when the deadline passes: it keeps running and still
  // refreshes the cache, so the next open has the new version.
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    // Use the preloaded response when the browser started one for us (see
    // activate). event.preloadResponse resolves to undefined when preload
    // is off or unsupported, so fall through to a normal fetch — and if the
    // preload itself rejected (offline), fall through too rather than let
    // that rejection stand in for the network attempt.
    let navWrite = Promise.resolve();
    const net = Promise.resolve(event.preloadResponse)
        .catch(() => undefined)
        .then((preloaded) => preloaded || fetch(req))
        .then((res) => {
          // ONLY a real page gets written over the cached shell. Without this
          // check a 404 or 502 from the host — a bad deploy, a paused Pages
          // build — was cached as index.html, so the app stayed broken offline
          // long after the host recovered. cachePut checks res.ok.
          // The clone happens here, before the page gets the response.
          navWrite = cachePut(req, res);
          return res;
        });

    // Registered synchronously, before respondWith: keeps the worker (and the
    // preload) alive until the network response has been written to the cache,
    // even when the deadline below already answered from cache.
    event.waitUntil(net.then(() => navWrite, () => {}).catch(() => {}));

    // Offline, or slower than the deadline. The static branch below was given
    // a real 504 in 03d for exactly this reason and this branch was left as it
    // was: with nothing cached — storage pressure evicted it, an install that
    // never completed, a navigation to a path the shell does not cover — both
    // matches miss and respondWith is handed `undefined`, which throws inside
    // the fetch handler and surfaces as an opaque network error instead of a
    // page. Always end on a Response. When nothing is cached there is nothing
    // better to answer with, so it waits for the network after all rather than
    // showing a 504 to somebody who is merely on a slow connection.
    const fromCache = () =>
      // ignoreSearch: a launch URL like ./?source=pwa still finds the shell.
      caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || caches.match('./index.html', { ignoreSearch: true }))
        .then((hit) => hit || net.catch(() => null))
        .then((hit) => hit || offlineResponse(req))
        .catch(() => offlineResponse(req));

    event.respondWith(new Promise((resolve) => {
      let settled = false;
      const done = (res) => { if (!settled) { settled = true; resolve(res); } };
      const timer = setTimeout(() => { fromCache().then(done, () => done(offlineResponse(req))); }, NAV_TIMEOUT_MS);
      net.then(
        (res) => { clearTimeout(timer); done(res); },
        ()    => { clearTimeout(timer); fromCache().then(done, () => done(offlineResponse(req))); }
      );
    }));
    return;
  }

  // ── Static assets: cache-first, refresh in the background ────
  // NOTE: respondWith() must always receive a Response. Offline with nothing
  // cached, the fetch rejects and the old `.catch(() => hit)` handed back
  // `undefined`, which throws inside the fetch handler and surfaces as an
  // opaque network error. A real 504 is returned instead.
  // The chain is built synchronously so event.waitUntil() can be called in
  // this tick (calling it later, after a cache hit had already answered, threw
  // InvalidStateError and the background refresh never landed).
  const hitP = caches.match(req);
  let staticWrite = Promise.resolve();
  const refresh = hitP.then((hit) =>
    fetch(req)
      .then((res) => {
        staticWrite = cachePut(req, res); // clone before anyone reads the body
        return res;
      })
      .catch(() => hit || null)
  );
  event.waitUntil(refresh.then(() => staticWrite, () => {}).catch(() => {}));
  event.respondWith(
    hitP.then((hit) => hit || refresh.then((res) => res || offlineResponse(req)))
      .catch(() => offlineResponse(req))
  );
});

function offlineResponse(req) {
  return new Response('Offline and not in the cache.', {
    status: 504,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

// v46: tapping a bill-reminder notification brings the app forward (or opens it).
// The notification itself is shown by the page (reg.showNotification) when the
// app is opened; there is no push server, so nothing is shown while it is closed.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) { try { await c.focus(); return; } catch (e) {} }
    }
    if (self.clients.openWindow) await self.clients.openWindow('./');
  })());
});
