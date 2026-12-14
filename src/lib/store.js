// store.js — persistência local das verificações (localStorage).
//
// Nada sai do aparelho: sem conta, sem servidor, sem analytics. Todo dado
// que volta do armazenamento (ou de um arquivo importado) passa pela
// mesma normalização estrita — campo desconhecido é descartado, texto
// tem teto, status fora da lista vira "pendente" (baseline A9/A10).
// Armazenamento cheio ou indisponível degrada com aviso, nunca quebra.

import { normalizarRespostas } from './checklist.js';
import { normalizarContrato } from './contract.js';
import { textoSeguro } from './validators.js';

export const CHAVE = 'temporada-segura:v1';
export const MAX_VERIFICACOES = 200;
export const MAX_IMPORTACAO_BYTES = 2_000_000;

const CAMPOS_ANUNCIO = [
  'titulo', 'link', 'cidade', 'precoAnunciado', 'precoReferencia',
  'entrada', 'saida', 'anunciante', 'creci', 'telefone',
  'chavePix', 'recebedor', 'canal',
];

export function normalizarAnuncio(bruto) {
  const saida = {};
  if (!bruto || typeof bruto !== 'object') return saida;
  for (const campo of CAMPOS_ANUNCIO) {
    saida[campo] = textoSeguro(bruto[campo], campo === 'link' ? 500 : 200).trim();
  }
  return saida;
}

export function normalizarVerificacao(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const id = textoSeguro(bruto.id, 64).replace(/[^a-zA-Z0-9-]/g, '');
  if (!id) return null;
  const criadoEm = Number.isFinite(bruto.criadoEm) ? bruto.criadoEm : Date.now();
  const atualizadoEm = Number.isFinite(bruto.atualizadoEm) ? bruto.atualizadoEm : criadoEm;
  return {
    id,
    criadoEm,
    atualizadoEm,
    anuncio: normalizarAnuncio(bruto.anuncio),
    respostas: normalizarRespostas(bruto.respostas),
    contrato: normalizarContrato(bruto.contrato),
  };
}

// IDs únicos: duplicado (importação adulterada, dado antigo) fica só
// com a primeira ocorrência — apagar/rotar por id nunca fica ambíguo.
function semIdsDuplicados(verificacoes) {
  const vistos = new Set();
  return verificacoes.filter((v) => {
    if (vistos.has(v.id)) return false;
    vistos.add(v.id);
    return true;
  });
}

export function novaVerificacao(anuncio = {}) {
  const agora = Date.now();
  const id = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `v-${agora.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return normalizarVerificacao({ id, criadoEm: agora, atualizadoEm: agora, anuncio, respostas: {}, contrato: {} });
}

function armazenamentoPadrao() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function carregar(storage = armazenamentoPadrao()) {
  if (!storage) return [];
  try {
    const bruto = storage.getItem(CHAVE);
    if (!bruto) return [];
    const dados = JSON.parse(bruto);
    if (!Array.isArray(dados)) return [];
    return semIdsDuplicados(dados.map(normalizarVerificacao).filter(Boolean)).slice(0, MAX_VERIFICACOES);
  } catch {
    return [];
  }
}

export function salvar(verificacoes, storage = armazenamentoPadrao()) {
  if (!storage) return { ok: false, motivo: 'Armazenamento local indisponível neste navegador.' };
  try {
    const limpas = semIdsDuplicados((Array.isArray(verificacoes) ? verificacoes : [])
      .map(normalizarVerificacao)
      .filter(Boolean)).slice(0, MAX_VERIFICACOES);
    storage.setItem(CHAVE, JSON.stringify(limpas));
    return { ok: true, total: limpas.length };
  } catch {
    return { ok: false, motivo: 'Não foi possível salvar no aparelho (armazenamento cheio ou bloqueado). Exporte as verificações para não perder.' };
  }
}

export function exportarJSON(verificacoes) {
  const limpas = semIdsDuplicados((Array.isArray(verificacoes) ? verificacoes : [])
    .map(normalizarVerificacao)
    .filter(Boolean));
  return JSON.stringify({ app: 'temporada-segura', versao: 1, verificacoes: limpas }, null, 2);
}

// Importação é entrada não confiável: teto de tamanho, JSON estrito,
// normalização item a item. Arquivo de outro app é recusado.
export function importarJSON(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_IMPORTACAO_BYTES) {
    return { ok: false, motivo: 'Arquivo grande demais ou inválido.' };
  }
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'O arquivo não é um JSON válido.' };
  }
  if (!dados || dados.app !== 'temporada-segura' || !Array.isArray(dados.verificacoes)) {
    return { ok: false, motivo: 'Este arquivo não é uma exportação do Temporada Segura.' };
  }
  const verificacoes = semIdsDuplicados(dados.verificacoes
    .map(normalizarVerificacao)
    .filter(Boolean)).slice(0, MAX_VERIFICACOES);
  return { ok: true, verificacoes };
}

// Apagar TUDO (LGPD): remove a chave inteira e confere relendo — true só
// se o armazenamento confirmou vazio. Falha devolve false, nunca confirma
// eliminação que não houve.
export function apagarTudo(storage = armazenamentoPadrao()) {
  if (!storage) return false;
  try {
    storage.removeItem(CHAVE);
    return storage.getItem(CHAVE) === null;
  } catch {
    return false;
  }
}
