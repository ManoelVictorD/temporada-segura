import { describe, expect, it } from 'vitest';
import { ITENS, calcularVeredito, normalizarRespostas } from '../src/lib/checklist.js';
import { EXEMPLOS } from '../src/lib/exemplos.js';
import { sinaisAutomaticos, gerarRelatorio } from '../src/lib/report.js';

const tudoOk = Object.fromEntries(ITENS.map((i) => [i.id, { status: 'ok', nota: '' }]));

describe('motor de veredito', () => {
  it('checklist completo sem alerta libera', () => {
    const v = calcularVeredito(tudoOk, []);
    expect(v.nivel).toBe('pode-avancar');
    expect(v.risco).toBe(0);
    expect(v.cobertura).toBe(100);
  });

  it('nada verificado nunca libera', () => {
    const v = calcularVeredito({}, []);
    expect(v.nivel).not.toBe('pode-avancar');
    expect(v.cobertura).toBe(0);
    expect(v.criticosPendentes.length).toBeGreaterThan(0);
  });

  it('item crítico em alerta trava em "não pague" mesmo com o resto ok', () => {
    const respostas = { ...tudoOk, 'recebedor-confere': { status: 'alerta', nota: '' } };
    const v = calcularVeredito(respostas, []);
    expect(v.nivel).toBe('nao-pague');
    expect(v.criticosAlerta).toContain('recebedor-confere');
  });

  it('item crítico pendente limita a cautela', () => {
    const respostas = { ...tudoOk };
    delete respostas['contrato-antes'];
    const v = calcularVeredito(respostas, []);
    expect(v.nivel).toBe('cautela');
  });

  it('"não se aplica" sai da conta', () => {
    const respostas = { ...tudoOk, 'creci-conferido': { status: 'na', nota: '' } };
    const v = calcularVeredito(respostas, []);
    expect(v.nivel).toBe('pode-avancar');
    expect(v.aplicaveis).toBe(ITENS.length - 1);
  });

  it('sinais automáticos somam risco com teto', () => {
    const v = calcularVeredito(tudoOk, [{ pontos: 25 }, { pontos: 30 }, { pontos: 40 }, { pontos: 40 }]);
    expect(v.risco).toBe(100);
    expect(v.nivel).toBe('nao-pague');
  });

  it('normalização descarta id desconhecido e status inválido', () => {
    const r = normalizarRespostas({
      'recebedor-confere': { status: 'talvez', nota: 'x'.repeat(999) },
      'item-inventado': { status: 'ok', nota: '' },
    });
    expect(r['recebedor-confere'].status).toBe('pendente');
    expect(r['recebedor-confere'].nota.length).toBe(300);
    expect(r['item-inventado']).toBeUndefined();
  });
});

describe('exemplos de demonstração', () => {
  it('golpe de Réveillon é "não pague"', () => {
    const ex = EXEMPLOS.find((e) => e.id === 'golpe-reveillon');
    const v = calcularVeredito(ex.respostas, sinaisAutomaticos(ex.anuncio));
    expect(v.nivel).toBe('nao-pague');
    expect(v.risco).toBeGreaterThanOrEqual(70);
  });

  it('legítimo bem verificado pode avançar', () => {
    const ex = EXEMPLOS.find((e) => e.id === 'legitimo');
    const v = calcularVeredito(ex.respostas, sinaisAutomaticos(ex.anuncio));
    expect(v.nivel).toBe('pode-avancar');
  });

  it('duvidoso fica em cautela (críticos pendentes)', () => {
    const ex = EXEMPLOS.find((e) => e.id === 'duvidoso');
    const v = calcularVeredito(ex.respostas, sinaisAutomaticos(ex.anuncio));
    expect(v.nivel).toBe('cautela');
    expect(v.criticosPendentes.length).toBeGreaterThan(0);
  });

  it('sinais do golpe incluem preço-isca e recebedor divergente', () => {
    const ex = EXEMPLOS.find((e) => e.id === 'golpe-reveillon');
    const ids = sinaisAutomaticos(ex.anuncio).map((s) => s.id);
    expect(ids).toContain('preco-isca');
    expect(ids).toContain('recebedor-divergente');
    expect(ids).toContain('link-suspeito');
  });

  it('relatório traz veredito e itens', () => {
    const ex = EXEMPLOS.find((e) => e.id === 'golpe-reveillon');
    const texto = gerarRelatorio({ anuncio: ex.anuncio, respostas: ex.respostas });
    expect(texto).toContain('VEREDITO: Não pague');
    expect(texto).toContain('[ALERTA]');
    expect(texto).toContain('SINAIS AUTOMÁTICOS');
  });
});
