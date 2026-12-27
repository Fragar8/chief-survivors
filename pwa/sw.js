/*
 * Service worker di Chief Survivors: rende il gioco installabile e giocabile offline.
 * VERSION e FILES vengono compilati da vite.config.ts a ogni build.
 * - Pagina HTML: prima la rete (così gli aggiornamenti arrivano subito), poi la cache.
 * - Tutto il resto: prima la cache, poi la rete.
 */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const SCOPE = self.registration.scope;
// Lo scope fa parte del nome: main (/) e dev (/dev/) condividono la stessa origine
const PREFIX = `chief:${SCOPE}:`;
const CACHE = PREFIX + VERSION;
const NAV_TIMEOUT_MS = 4000;
// I file sono statici: l'intestazione Vary del server non deve farli scartare
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // 'no-cache' rivalida con ETag: i file invariati non vengono riscaricati
      .then((cache) => cache.addAll(FILES.map((f) => new Request(new URL(f, SCOPE), { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function page(request) {
  const cached = await (await caches.open(CACHE)).match(SCOPE, MATCH);
  if (!cached) return fetch(request);
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT_MS));
  return Promise.race([fetch(request).catch(() => cached), timeout]);
}

async function asset(request) {
  const cached = await (await caches.open(CACHE)).match(request, MATCH);
  return cached ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  // La versione di prova ha il proprio service worker
  if (new URL(request.url).pathname.startsWith(new URL('dev/', SCOPE).pathname)) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : asset(request));
});
