// Teste adversário (baseline A21): entradas hostis contra as funções
// puras e contra a importação. Nada aqui pode lançar exceção, vazar
// campo desconhecido ou liberar veredito com dado adulterado.
import { describe, expect, it } from 'vitest';
import { calcularVeredito } from '../src/lib/checklist.js';
import { gerarContrato } from '../src/lib/contract.js';
import { gerarRelatorio, sinaisAutomaticos } from '../src/lib/report.js';
import { importarJSON, normalizarVerificacao } from '../src/lib/store.js';
import {
  analisarChavePix, analisarLink, compararNomes, textoSeguro,
} from '../src/lib/validators.js';

const HOSTIS = [
  null, undefined, 42, true, [], {}, { status: 'ok' },
  '<script>alert(1)</script>', '"; DROP TABLE verificacoes; --',
  '\u0000\u0001\u001f', 'a'.repeat(100_000), '🏖️'.repeat(5000),
  { __proto__: { admin: true } }, { constructor: { prototype: {} } },
];

describe('entradas hostis não quebram nada', () => {
  it('validadores aceitam qualquer lixo', () => {
    for (const lixo of HOSTIS) {
      expect(() => analisarChavePix(lixo)).not.toThrow();
      expect(() => analisarLink(lixo)).not.toThrow();
      expect(() => compararNomes(lixo, lixo)).not.toThrow();
      expect(() => sinaisAutomaticos(lixo)).not.toThrow();
      expect(() => gerarContrato(lixo)).not.toThrow();
      expect(() => gerarRelatorio(lixo)).not.toThrow();
    }
  });

  it('textoSeguro corta tamanho e remove controle', () => {
    expect(textoSeguro('a'.repeat(10_000)).length).toBe(500);
    expect(textoSeguro('a\u0000b\u001fc')).toBe('abc');
    expect(textoSeguro(42)).toBe('');
  });

  it('veredito com respostas adulteradas não libera', () => {
    // Tentativa: status forjado, item inventado, sinal com pontos negativos.
    const v = calcularVeredito(
      { 'recebedor-confere': { status: 'OK!!!', nota: '' }, inventado: { status: 'ok' } },
      [{ pontos: -1000 }, { pontos: 'muito' }, null],
    );
    expect(v.nivel).not.toBe('pode-avancar');
    expect(v.risco).toBeGreaterThan(0);
  });

  it('importação hostil é normalizada ou recusada', () => {
    const payload = JSON.stringify({
      app: 'temporada-segura',
      verificacoes: [{
        id: '../../etc/passwd',
        anuncio: { titulo: '<img src=x onerror=alert(1)>', link: 'javascript:alert(1)' },
        respostas: { 'recebedor-confere': { status: 'ok', nota: 'x'.repeat(50_000) } },
        contrato: { locadorNome: 'A'.repeat(50_000) },
        campoExtra: 'não pode passar',
      }],
    });
    const r = importarJSON(payload);
    expect(r.ok).toBe(true);
    const v = r.verificacoes[0];
    expect(v.id).not.toContain('/');
    expect(v.campoExtra).toBeUndefined();
    expect(v.respostas['recebedor-confere'].nota.length).toBe(300);
    expect(v.contrato.locadorNome.length).toBe(300);
  });

  it('normalizarVerificacao recusa o que não tem id válido', () => {
    expect(normalizarVerificacao(null)).toBeNull();
    expect(normalizarVerificacao({ id: '///' })).toBeNull();
    expect(normalizarVerificacao('texto')).toBeNull();
  });

  it('link javascript: não é tratado como ok', () => {
    expect(analisarLink('javascript:alert(1)').nivel).not.toBe('ok');
  });
});
