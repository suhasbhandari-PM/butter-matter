// Deliberately does nothing: no caching, no offline copies.
// Browsers skip it on a hard refresh (Ctrl+Shift+R), which is how index.html tells that from a normal refresh.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
