// tests/auditoria-1412.test.js — regressões da auditoria 14/12/2026 (A69):
// SW com cache versionado + index network-first + expurgo de assets
// velhos, apagar-tudo conferido e ID com crypto.randomUUID.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { apagarTudo, carregar, novaVerificacao, salvar, CHAVE } from '../src/lib/store.js';

const here = dirname(fileURLToPath(import.meta.url));
const SW = readFileSync(join(here, '..', 'public', 'sw.js'), 'utf8');

function carregarSw({ fetchImpl, cacheEntries = [] } = {}) {
  const handlers = {};
  const deleted = [];
  const puts = [];
  const cacheStub = {
    addAll: async () => {},
    put: async (request) => { puts.push(request.url); },
    keys: async () => cacheEntries.map((url) => ({ url })),
    delete: async (request) => { deleted.push(request.url); return true; },
    match: async () => undefined,
  };
  const sandbox = {
    self: {
      location: { origin: 'https://exemplo.test', href: 'https://exemplo.test/temporada-segura/sw.js' },
      addEventListener: (evento, fn) => { handlers[evento] = fn; },
      skipWaiting: () => {},
      clients: { claim: () => {} },
    },
    caches: {
      open: async () => cacheStub,
      keys: async () => ['temporada-segura-v1', 'temporada-segura-v2'],
      delete: async (nome) => { deleted.push(nome); return true; },
      match: async () => undefined,
    },
    fetch: fetchImpl,
    URL,
    Promise,
  };
  vm.createContext(sandbox);
  vm.runInContext(SW, sandbox);
  return { handlers, deleted, puts };
}

function eventoFetch(url, mode = 'navigate') {
  let resposta;
  const esperas = [];
  return {
    request: { method: 'GET', url, mode },
    respondWith: (p) => { resposta = p; },
    waitUntil: (p) => { esperas.push(p); },
    get resposta() { return resposta; },
    esperas,
  };
}

describe('service worker (A29)', () => {
  it('cache versionado v3 e activate apaga o cache anterior', async () => {
    expect(SW).toContain("const CACHE_NAME = 'temporada-segura-v3'");
    const { handlers, deleted } = carregarSw({ fetchImpl: async () => { throw new Error('x'); } });
    let pronto;
    handlers.activate({ waitUntil: (p) => { pronto = p; } });
    await pronto;
    expect(deleted).toContain('temporada-segura-v1');
    expect(deleted).toContain('temporada-segura-v2');
    expect(deleted).not.toContain('temporada-segura-v3');
  });

  it('index é network-first: shell novo vence o cache', async () => {
    const novo = new Response('<html>shell novo</html>', { status: 200 });
    const { handlers } = carregarSw({ fetchImpl: async () => novo });
    const evento = eventoFetch('https://exemplo.test/temporada-segura/');
    handlers.fetch(evento);
    const resposta = await evento.resposta;
    expect(await resposta.text()).toContain('shell novo');
  });

  it('expurga asset com hash que o index novo não referencia', async () => {
    const html = '<script src="./assets/index-NOVO.js"></script>';
    const { handlers, deleted } = carregarSw({
      fetchImpl: async () => new Response(html, { status: 200 }),
      cacheEntries: [
        'https://exemplo.test/temporada-segura/assets/index-VELHO.js',
        'https://exemplo.test/temporada-segura/assets/index-NOVO.js',
      ],
    });
    const evento = eventoFetch('https://exemplo.test/temporada-segura/index.html');
    handlers.fetch(evento);
    await evento.resposta;
    await Promise.all(evento.esperas);
    expect(deleted).toContain('https://exemplo.test/temporada-segura/assets/index-VELHO.js');
    expect(deleted).not.toContain('https://exemplo.test/temporada-segura/assets/index-NOVO.js');
  });
});

describe('apagar tudo + randomUUID', () => {
  it('novaVerificacao usa UUID', () => {
    expect(novaVerificacao().id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('apagarTudo remove e confere relendo', () => {
    const dados = new Map();
    const storage = {
      getItem: (k) => dados.get(k) ?? null,
      setItem: (k, v) => dados.set(k, v),
      removeItem: (k) => dados.delete(k),
    };
    salvar([novaVerificacao({ titulo: 'Casa' })], storage);
    expect(carregar(storage)).toHaveLength(1);
    expect(apagarTudo(storage)).toBe(true);
    expect(dados.has(CHAVE)).toBe(false);
    expect(carregar(storage)).toHaveLength(0);
  });

  it('apagarTudo não confirma se o armazenamento falha', () => {
    const storage = {
      getItem: () => '[]',
      setItem: () => {},
      removeItem: () => { throw new Error('bloqueado'); },
    };
    expect(apagarTudo(storage)).toBe(false);
    expect(apagarTudo(null)).toBe(false);
  });
});
