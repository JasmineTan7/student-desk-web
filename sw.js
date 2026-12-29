const C = 'student-desk-v186';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'lib.js', 'accounts.js', 'layout.js', 'planner2.js', 'v38.js', 'pay.js', 'exams.js', 'edx.js', 'portfolio.js', 'resources.js', 'reorg.js', 'sendbills.js', 'invoice.js', 'todo.js', 'stform.js', 'sp.js', 'sdnav.js', 'sp.css', 'tmcore.js', 'timing.js', 'rows.css', 'rows.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// App files: network first, so a new version shows on the very next open; the saved copy is used only when offline.
// Only good (200) responses are saved. Data requests (Google) are never intercepted.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r && r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request).then(hit => hit || caches.match('index.html'))));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return clients.openWindow('./');
  }));
});
