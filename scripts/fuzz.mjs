// fuzz.mjs — fuzzing das funções puras (baseline A46).
// 2000 iterações com seed fixo (reprodutível): entradas aleatórias e
// hostis contra validadores, veredito, contrato, relatório e importação.
// Qualquer exceção ou invariante quebrada reprova o CI.

import { calcularVeredito } from '../src/lib/checklist.js';
import { gerarContrato, validarContrato } from '../src/lib/contract.js';
import { gerarRelatorio, sinaisAutomaticos } from '../src/lib/report.js';
import { importarJSON, normalizarVerificacao } from '../src/lib/store.js';
import {
  analisarChavePix, analisarCreci, analisarLink, analisarPeriodo,
  analisarPreco, compararNomes, cpfValido, cnpjValido, parseValor,
  telefoneValido, textoSeguro,
} from '../src/lib/validators.js';

const ITERACOES = 2000;
let seed = 20261212;
function rand() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
const ALFABETO = 'abcXYZ019 .-/()@<>"\'\u0000🏖️áéç';
function lixo(max = 80) {
  const n = Math.floor(rand() * max);
  let s = '';
  for (let i = 0; i < n; i += 1) s += ALFABETO[Math.floor(rand() * ALFABETO.length)];
  return s;
}
function valorAleatorio() {
  const r = rand();
  if (r < 0.55) return lixo();
  if (r < 0.65) return Math.floor(rand() * 1e9) - 5e8;
  if (r < 0.75) return null;
  if (r < 0.85) return { status: lixo(10), nota: lixo(400) };
  return [lixo(10), lixo(10)];
}

let falhas = 0;
function check(nome, fn) {
  try {
    fn();
  } catch (erro) {
    falhas += 1;
    console.error(`FUZZ FALHOU em ${nome}: ${erro.message}`);
  }
}

for (let i = 0; i < ITERACOES; i += 1) {
  const a = valorAleatorio();
  const b = valorAleatorio();
  check('validadores', () => {
    cpfValido(a); cnpjValido(a); telefoneValido(a); parseValor(a);
    analisarChavePix(a); analisarCreci(a); analisarLink(a);
    analisarPreco(a, b); compararNomes(a, b);
    analisarPeriodo(lixo(12), lixo(12));
    if (textoSeguro(a).length > 500) throw new Error('textoSeguro estourou o teto');
  });
  check('veredito', () => {
    const respostas = {};
    for (let j = 0; j < 8; j += 1) respostas[lixo(24)] = valorAleatorio();
    const v = calcularVeredito(respostas, [valorAleatorio(), { pontos: rand() * 200 - 50 }]);
    if (!(v.risco >= 0 && v.risco <= 100)) throw new Error(`risco fora da faixa: ${v.risco}`);
    if (!(v.cobertura >= 0 && v.cobertura <= 100)) throw new Error('cobertura fora da faixa');
    if (v.criticosAlerta.length > 0 && v.nivel !== 'nao-pague') throw new Error('trava de crítico falhou');
  });
  check('contrato e relatório', () => {
    const anuncio = { titulo: lixo(), link: lixo(), precoAnunciado: lixo(12), recebedor: lixo(), anunciante: lixo() };
    sinaisAutomaticos(anuncio);
    gerarRelatorio({ anuncio, respostas: {} });
    gerarContrato({ locadorNome: lixo(400), valorTotal: lixo(12), valorSinal: lixo(12) });
    validarContrato(valorAleatorio());
  });
  check('importação', () => {
    importarJSON(lixo(300));
    normalizarVerificacao(valorAleatorio());
  });
}

if (falhas > 0) {
  console.error(`FUZZ: ${falhas} falha(s) em ${ITERACOES} iterações.`);
  process.exit(1);
}
console.log(`FUZZ OK: ${ITERACOES} iterações sem crash nem invariante quebrada.`);
