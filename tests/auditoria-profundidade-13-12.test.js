// Auditoria de profundidade 13/12/2026 — bordas de comportamento que a
// suíte original não cobria: limiares exatos de preço/período, fail-closed
// do veredito, tetos e falhas de armazenamento, sinais automáticos um a um
// e o contrato nos limites (50% de sinal, sinal = total, vazio).
import { describe, expect, it } from 'vitest';
import { ITENS, calcularVeredito, itemPorId, pontosDosSinais } from '../src/lib/checklist.js';
import { gerarContrato, normalizarContrato, validarContrato } from '../src/lib/contract.js';
import { gerarRelatorio, sinaisAutomaticos } from '../src/lib/report.js';
import {
  MAX_IMPORTACAO_BYTES, MAX_VERIFICACOES, carregar, exportarJSON,
  importarJSON, normalizarAnuncio, novaVerificacao, salvar,
} from '../src/lib/store.js';
import {
  analisarChavePix, analisarCreci, analisarLink, analisarPeriodo,
  analisarPreco, compararNomes, formatarBRL, formatarDocumento,
  parseValor, soDigitos, telefoneValido, textoSeguro,
} from '../src/lib/validators.js';

describe('veredito: fail-closed e tetos de sinais', () => {
  it('todos os itens "não se aplica" nunca libera (risco 100, cobertura 0)', () => {
    const respostas = Object.fromEntries(ITENS.map((i) => [i.id, { status: 'na' }]));
    const v = calcularVeredito(respostas);
    expect(v.nivel).toBe('nao-pague');
    expect(v.risco).toBe(100);
    expect(v.cobertura).toBe(0);
    expect(v.aplicaveis).toBe(0);
  });

  it('pontosDosSinais: teto de 40 por sinal, negativo e lixo valem 0', () => {
    expect(pontosDosSinais([{ pontos: 999 }, { pontos: -50 }, { pontos: NaN }, {}, null, 'x'])).toBe(40);
    expect(pontosDosSinais('não é lista')).toBe(0);
    expect(pontosDosSinais(undefined)).toBe(0);
  });

  it('sinais sozinhos derrubam checklist perfeito para não-pague', () => {
    const respostas = Object.fromEntries(ITENS.map((i) => [i.id, { status: 'ok' }]));
    const v = calcularVeredito(respostas, [{ pontos: 40 }, { pontos: 40 }]);
    expect(v.risco).toBe(80);
    expect(v.nivel).toBe('nao-pague');
  });

  it('itemPorId: conhecido devolve o item, desconhecido devolve null', () => {
    expect(itemPorId(ITENS[0].id).id).toBe(ITENS[0].id);
    expect(itemPorId('nao-existe')).toBeNull();
    expect(itemPorId(undefined)).toBeNull();
    expect(itemPorId('__proto__')).toBeNull();
  });
});

describe('preço, valor e período nos limiares exatos', () => {
  it('desconto de exatamente 50/30/15% cai na faixa de cima', () => {
    expect(analisarPreco(500, 1000).nivel).toBe('isca');
    expect(analisarPreco(700, 1000).nivel).toBe('suspeito');
    expect(analisarPreco(850, 1000).nivel).toBe('atencao');
    expect(analisarPreco(860, 1000).nivel).toBe('compativel');
    // Acima da referência não é isca: desconto negativo é compatível.
    expect(analisarPreco(1200, 1000)).toMatchObject({ nivel: 'compativel', descontoPct: -20 });
    expect(analisarPreco(0, 1000).nivel).toBe('isca');
    expect(analisarPreco(500, 0).nivel).toBe('sem-dados');
  });

  it('parseValor: teto, sinal, expoente e agrupamentos', () => {
    expect(parseValor('10.000.000')).toBe(10_000_000);
    expect(parseValor('10.000.001')).toBeNull();
    expect(parseValor('-5')).toBeNull();
    expect(parseValor('1e9')).toBeNull();
    expect(parseValor('1,2,3')).toBeNull();
    expect(parseValor('7.500')).toBe(7500); // milhar pt-BR, não decimal
    expect(parseValor('1234.56')).toBe(1234.56);
    expect(parseValor(Infinity)).toBeNull();
    expect(parseValor(true)).toBeNull();
    expect(formatarBRL(NaN)).toContain('0,00');
    expect(formatarBRL('lixo')).toContain('0,00');
  });

  it('período: 365 noites vale, 366 não; julho e janeiro são alta', () => {
    expect(analisarPeriodo('2026-01-01', '2027-01-01')).toMatchObject({ valido: true, noites: 365 });
    expect(analisarPeriodo('2026-01-01', '2027-01-02').valido).toBe(false);
    expect(analisarPeriodo('2026-07-10', '2026-07-12').altaTemporada).toBe(true);
    expect(analisarPeriodo('2026-03-10', '2026-03-12').altaTemporada).toBe(false);
    expect(analisarPeriodo('2026-03-10', '2026-03-10').valido).toBe(false);
    expect(analisarPeriodo(null, undefined)).toMatchObject({ valido: false, noites: null });
  });

  // Regressão (auditoria de profundidade 13/12): Date.parse rolava
  // 2026-02-30 para março e o período inexistente era aceito.
  it('período: data inexistente é recusada, bissexto real vale', () => {
    expect(analisarPeriodo('2026-02-30', '2026-03-05')).toMatchObject({ valido: false, noites: null });
    expect(analisarPeriodo('2026-02-27', '2026-02-30').valido).toBe(false);
    expect(analisarPeriodo('2026-04-31', '2026-05-02').valido).toBe(false); // abril tem 30 dias
    expect(analisarPeriodo('2026-13-01', '2026-13-05').valido).toBe(false);
    expect(analisarPeriodo('2027-02-29', '2027-03-02').valido).toBe(false); // 2027 não é bissexto
    expect(analisarPeriodo('2028-02-29', '2028-03-02')).toMatchObject({ valido: true, noites: 2 });
  });

  // Regressão (auditoria de profundidade 13/12): Number() aceitava
  // hexadecimal/binário/octal/expoente como preço.
  it('parseValor: hexadecimal e formato não-monetário são recusados', () => {
    expect(parseValor('0x10')).toBeNull();
    expect(parseValor('0XFF')).toBeNull();
    expect(parseValor('0b101')).toBeNull();
    expect(parseValor('0o17')).toBeNull();
    expect(parseValor('1e3')).toBeNull();
    expect(parseValor('+5')).toBeNull();
    expect(parseValor('R$ 1.234,56')).toBe(1234.56); // monetário continua valendo
  });
});

describe('link, nomes, CRECI, telefone e documento — bordas', () => {
  it('marca como subdomínio de estranho ou grudada é suspeito; oficial passa', () => {
    expect(analisarLink('https://airbnb.com.evil.example').nivel).toBe('suspeito');
    expect(analisarLink('https://evilairbnb.example').nivel).toBe('suspeito');
    expect(analisarLink('https://www.airbnb.com.br/rooms/1').nivel).toBe('ok');
    expect(analisarLink('https://xn--irbnb-2ya.example').nivel).toBe('suspeito');
    expect(analisarLink('airbnb.com/rooms/1').nivel).toBe('ok'); // sem esquema assume https
    expect(analisarLink('https://sub.bit.ly/x').nivel).toBe('suspeito');
    expect(analisarLink('')).toMatchObject({ nivel: 'sem-dados' });
    expect(analisarLink(42)).toMatchObject({ nivel: 'sem-dados' });
  });

  it('compararNomes: um nome em comum é fraco, não parcial', () => {
    expect(compararNomes('Ana Prado Silva', 'Ana Souza Lima').nivel).toBe('fraco');
    expect(compararNomes('Ana de Prado', 'ANA PRADO').nivel).toBe('identico');
    expect(compararNomes('A Prado', 'Prado').nivel).toBe('identico'); // inicial de 1 letra sai
    expect(compararNomes(null, 'Ana')).toMatchObject({ nivel: 'sem-dados', similaridade: 0 });
  });

  it('CRECI: vazio, jurídico, sem letra e dígitos demais', () => {
    expect(analisarCreci('')).toMatchObject({ informado: false, formatoOk: false });
    expect(analisarCreci('12.345-J')).toMatchObject({ formatoOk: true, tipo: 'juridica' });
    expect(analisarCreci('123456')).toMatchObject({ formatoOk: true, tipo: 'nao-declarado' });
    expect(analisarCreci('12345678-F').formatoOk).toBe(false); // 8 dígitos não é CRECI
    expect(analisarCreci('abc').formatoOk).toBe(false);
  });

  it('telefone: fixo, +55, DDD inexistente e celular sem 9', () => {
    expect(telefoneValido('(11) 3456-7890')).toBe(true); // fixo 10 dígitos
    expect(telefoneValido('+55 11 98765-4321')).toBe(true);
    expect(telefoneValido('(20) 98765-4321')).toBe(false); // DDD 20 não existe
    expect(telefoneValido('(11) 88765-4321')).toBe(false); // celular sem o 9
    expect(telefoneValido(11987654321)).toBe(false); // tipo errado não quebra
  });

  it('formatarDocumento e soDigitos/textoSeguro com tipo errado e teto', () => {
    expect(formatarDocumento('12345678909')).toBe('123.456.789-09');
    expect(formatarDocumento('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarDocumento('123')).toBe('123');
    expect(formatarDocumento(null)).toBe('');
    expect(soDigitos('a1b2'.repeat(30))).toHaveLength(32);
    expect(textoSeguro('a\u0000b\u007fc')).toBe('abc');
    expect(textoSeguro(123)).toBe('');
  });

  it('chave Pix: telefone válido não vira documento-inválido; e-mail quebrado é desconhecida', () => {
    expect(analisarChavePix('(11) 98765-4321').tipo).toBe('telefone');
    expect(analisarChavePix('dono@exemplo').tipo).toBe('desconhecida');
    expect(analisarChavePix('12345678901').tipo).toBe('documento-invalido');
    expect(analisarChavePix('   ')).toMatchObject({ tipo: 'vazia', valida: false });
  });
});

describe('sinais automáticos e relatório', () => {
  it('cada sinal dispara com os pontos certos, isolado', () => {
    const ids = (anuncio) => sinaisAutomaticos(anuncio).map((s) => [s.id, s.pontos]);
    expect(ids({ precoAnunciado: '400', precoReferencia: '1000' })).toEqual([['preco-isca', 25]]);
    expect(ids({ anunciante: 'Ana Prado', recebedor: 'Carlos Menezes' })).toEqual([['recebedor-divergente', 30]]);
    expect(ids({ chavePix: '123e4567-e89b-12d3-a456-426614174000' })).toEqual([['chave-aleatoria', 8]]);
    expect(ids({ chavePix: '12345678901' })).toEqual([['chave-invalida', 20]]);
    expect(ids({ link: 'https://bit.ly/x' })).toEqual([['link-suspeito', 15]]);
    expect(ids({ creci: 'abc' })).toEqual([['creci-formato', 10]]);
    expect(ids({ telefone: '123' })).toEqual([['telefone-invalido', 6]]);
    expect(ids({})).toEqual([]);
    expect(sinaisAutomaticos(null)).toEqual([]);
    expect(sinaisAutomaticos('lixo')).toEqual([]);
  });

  it('alta temporada só soma quando o preço também está baixo', () => {
    const base = { entrada: '2026-12-29', saida: '2027-01-03' };
    const barato = sinaisAutomaticos({ ...base, precoAnunciado: '700', precoReferencia: '1000' });
    expect(barato.map((s) => s.id)).toContain('alta-temporada-barata');
    const justo = sinaisAutomaticos({ ...base, precoAnunciado: '1000', precoReferencia: '1000' });
    expect(justo).toEqual([]);
  });

  it('relatório de verificação vazia/nula não quebra e nunca libera', () => {
    for (const entrada of [null, undefined, {}, { anuncio: null, respostas: null }]) {
      const texto = gerarRelatorio(entrada);
      expect(texto).toContain('VEREDITO:');
      expect(texto).not.toContain('Pode avançar');
      expect(texto).toContain('Nenhum dado saiu do aparelho');
    }
  });

  it('relatório marca crítico, nota e sinal automático', () => {
    const texto = gerarRelatorio({
      anuncio: { titulo: 'Casa', link: 'https://bit.ly/x' },
      respostas: { [ITENS[0].id]: { status: 'alerta', nota: 'foto de hotel' } },
    });
    expect(texto).toContain('SINAIS AUTOMÁTICOS:');
    expect(texto).toContain('[ALERTA]');
    expect(texto).toContain('(crítico)');
    expect(texto).toContain('Nota: foto de hotel');
  });
});

describe('armazenamento: tetos, falha e importação hostil', () => {
  const memoria = () => {
    const mapa = new Map();
    return {
      getItem: (k) => mapa.get(k) ?? null,
      setItem: (k, v) => mapa.set(k, v),
    };
  };

  it('salvar/carregar respeitam o teto de verificações', () => {
    const muitas = Array.from({ length: MAX_VERIFICACOES + 25 }, (_, i) => ({ id: `v-${i}` }));
    const storage = memoria();
    expect(salvar(muitas, storage)).toEqual({ ok: true, total: MAX_VERIFICACOES });
    expect(carregar(storage)).toHaveLength(MAX_VERIFICACOES);
  });

  it('storage que lança (cota/modo privado) degrada com aviso, sem exceção', () => {
    const quebrado = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('cota cheia'); },
    };
    expect(carregar(quebrado)).toEqual([]);
    const resultado = salvar([novaVerificacao()], quebrado);
    expect(resultado.ok).toBe(false);
    expect(resultado.motivo).toContain('Exporte');
    expect(salvar([], null).ok).toBe(false);
    expect(carregar(null)).toEqual([]);
  });

  it('importação: teto de bytes, tipo errado e itens inválidos descartados', () => {
    expect(importarJSON('x'.repeat(MAX_IMPORTACAO_BYTES + 1)).ok).toBe(false);
    expect(importarJSON(42).ok).toBe(false);
    expect(importarJSON('{"app":"temporada-segura","verificacoes":"não-lista"}').ok).toBe(false);
    const misto = importarJSON(JSON.stringify({
      app: 'temporada-segura', versao: 1,
      verificacoes: [{ id: 'ok-1' }, { semId: true }, null, 'lixo', { id: 'ok-1' }],
    }));
    expect(misto.ok).toBe(true);
    expect(misto.verificacoes.map((v) => v.id)).toEqual(['ok-1']);
  });

  it('normalizarAnuncio descarta campo desconhecido e corta texto', () => {
    const anuncio = normalizarAnuncio({ titulo: 'x'.repeat(500), campoInventado: 'y', link: 'z'.repeat(600) });
    expect(anuncio.titulo).toHaveLength(200);
    expect(anuncio.link).toHaveLength(500);
    expect(anuncio).not.toHaveProperty('campoInventado');
    expect(normalizarAnuncio(null)).toEqual({});
    expect(exportarJSON('lixo')).toContain('"verificacoes": []');
  });
});

describe('contrato nos limites', () => {
  const completo = {
    locadorNome: 'Ana Prado', locadorDocumento: '123.456.789-09',
    locatarioNome: 'João Silva', locatarioDocumento: '123.456.789-09',
    imovelEndereco: 'Rua A, 100', entrada: '2027-01-10', saida: '2027-01-17',
    valorTotal: '1000', valorSinal: '500',
    chavePix: 'ana@exemplo.com', recebedorNome: 'Ana Prado',
  };

  it('sinal de exatamente 50% não gera aviso; 51% gera', () => {
    expect(validarContrato(completo).avisos).toEqual([]);
    const acima = validarContrato({ ...completo, valorSinal: '510' });
    expect(acima.avisos.some((a) => a.includes('51%'))).toBe(true);
  });

  it('sinal igual ao total avisa 100%; maior que o total avisa os dois', () => {
    const igual = validarContrato({ ...completo, valorSinal: '1000' });
    expect(igual.avisos.some((a) => a.includes('100%'))).toBe(true);
    const maior = validarContrato({ ...completo, valorSinal: '1500' });
    expect(maior.avisos.some((a) => a.includes('maior que o valor total'))).toBe(true);
    // Restante nunca fica negativo no texto gerado.
    expect(gerarContrato({ ...completo, valorSinal: '1500' })).toContain('restante de R$');
    expect(gerarContrato({ ...completo, valorSinal: '1500' })).not.toContain('-R$');
  });

  it('contrato vazio: faltando lista os obrigatórios e o texto usa marcadores', () => {
    const v = validarContrato({});
    expect(v.completo).toBe(false);
    expect(v.faltando.length).toBeGreaterThanOrEqual(10);
    const texto = gerarContrato(null);
    expect(texto).toContain('CONTRATO DE LOCAÇÃO POR TEMPORADA');
    expect(texto).toContain('____');
    expect(texto).toContain('Lei nº 8.245/1991');
    expect(normalizarContrato('lixo').locadorNome).toBe('');
  });

  it('datas ISO viram dd/mm/aaaa e documento sai formatado', () => {
    const texto = gerarContrato(completo);
    expect(texto).toContain('10/01/2027');
    expect(texto).toContain('17/01/2027');
    expect(texto).toContain('123.456.789-09');
  });
});
