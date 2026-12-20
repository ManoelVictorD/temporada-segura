// Service worker do Temporada Segura (baseline A29).
//
// Cacheia SÓ o shell do app e os assets públicos versionados. NUNCA
// cacheia dado de verificação, resposta de API — não há API, e o
// armazenamento local é o único lugar onde dado do usuário vive.
//
// Atualização (auditoria 14/12/2026): o nome do cache é versionado
// (subir a versão apaga o cache anterior no activate) E o index é
// network-first — build novo aparece na visita seguinte, sem ficar preso
// no shell velho. Ao receber um index novo, assets com hash que ele não
// referencia mais são expurgados do cache (não acumulam até a cota).
// Assets com hash continuam cache-first (imutáveis); offline, o index
// cacheado responde. Registro com updateViaCache:'none' no main.js.

const CACHE_NAME = 'temporada-segura-v3';
// Só caminhos ESTÁVEIS entram no precache: o bundle JS/CSS tem hash no
// nome e muda a cada build — ele é cacheado em runtime (ver o fetch
// abaixo), nunca listado aqui. Listar um caminho que não existe no dist
// faria o install falhar e o worker nunca ativar.
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './frame-buster.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isShellPath(path) {
  // Sem o filtro de vazio, './' viraria '' e endsWith('') é sempre
  // true — qualquer GET same-origin entraria no cache (A29).
  return SHELL.some((p) => p.replace('./', '') !== '' && path.endsWith(p.replace('./', '')));
}

function isAssetPath(path) {
  return /\/assets\/[^/]+\.(js|css|png|woff2?)$/.test(path);
}

// Expurgo: apaga do cache os assets com hash que o index novo não
// referencia mais. Best-effort — falha aqui nunca quebra a navegação.
async function expurgarAssetsVelhos(cache, indexResponse) {
  try {
    const html = await indexResponse.clone().text();
    const referenciados = new Set(
      [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) =>
        new URL(m[1], self.location.href).pathname,
      ),
    );
    if (referenciados.size === 0) return;
    const chaves = await cache.keys();
    await Promise.all(
      chaves
        .filter((req) => {
          const path = new URL(req.url).pathname;
          return isAssetPath(path) && !referenciados.has(path);
        })
        .map((req) => cache.delete(req)),
    );
  } catch {
    // Sem expurgo nesta visita; o próximo index novo tenta de novo.
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Só GET do mesmo origin entra no cache. POST, cross-origin e
  // chrome-extension nunca passam por aqui.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  const url = new URL(request.url);
  const isIndex =
    request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  if (isIndex) {
    // Network-first: shell novo na hora; cache só como fallback offline.
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
            event.waitUntil(expurgarAssetsVelhos(cache, response));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          return cached ?? caches.match('./index.html', { ignoreSearch: true });
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          // Guarda no cache SÓ asset público versionado: o shell listado
          // acima ou qualquer arquivo em ./assets/ (nome com hash de
          // conteúdo, imutável). Nunca dado dinâmico — o app não tem API
          // e o armazenamento local é o único lugar de dado do usuário.
          if (response.ok && (isShellPath(url.pathname) || isAssetPath(url.pathname))) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached ?? Promise.reject(new Error('offline')));
      return cached ?? network;
    }),
  );
});
