import { describe, expect, it } from 'vitest';
import { gerarContrato, validarContrato } from '../src/lib/contract.js';
import {
  carregar, salvar, novaVerificacao, exportarJSON, importarJSON, CHAVE,
} from '../src/lib/store.js';

const completo = {
  locadorNome: 'Marina Duarte Imóveis',
  locadorDocumento: '11.222.333/0001-81',
  locatarioNome: 'Ana Souza',
  locatarioDocumento: '123.456.789-09',
  imovelEndereco: 'Rua das Palmeiras, 123, apto 45, Florianópolis — SC',
  entrada: '2027-01-10',
  saida: '2027-01-17',
  valorTotal: '4200',
  valorSinal: '1260',
  chavePix: '11.222.333/0001-81',
  recebedorNome: 'Marina Duarte Imóveis',
};

describe('contrato-modelo', () => {
  it('gera contrato com dados, valores e cláusulas', () => {
    const texto = gerarContrato(completo);
    expect(texto).toContain('CONTRATO DE LOCAÇÃO POR TEMPORADA');
    expect(texto).toContain('Rua das Palmeiras, 123');
    expect(texto).toContain('10/01/2027');
    expect(texto).toContain('17/01/2027');
    expect(texto).toContain('R$');
    expect(texto).toContain('CANCELAMENTO');
    expect(texto).toContain('gov.br');
  });

  it('validação aponta faltantes e sinal abusivo', () => {
    expect(validarContrato({}).completo).toBe(false);
    expect(validarContrato(completo).completo).toBe(true);
    const abusivo = validarContrato({ ...completo, valorSinal: '4200' });
    expect(abusivo.avisos.some((a) => a.includes('100%'))).toBe(true);
  });

  it('recebedor diferente do locador gera aviso', () => {
    const r = validarContrato({ ...completo, recebedorNome: 'Terceiro Desconhecido' });
    expect(r.avisos.some((a) => a.includes('não é o locador'))).toBe(true);
  });

  it('documento inválido gera aviso, não quebra', () => {
    const r = validarContrato({ ...completo, locadorDocumento: '123.456.789-00' });
    expect(r.avisos.length).toBeGreaterThan(0);
    expect(() => gerarContrato(null)).not.toThrow();
  });
});

function storageFalso() {
  const mapa = new Map();
  return {
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, v),
    mapa,
  };
}

describe('armazenamento local', () => {
  it('salva e carrega com normalização', () => {
    const storage = storageFalso();
    const v = novaVerificacao({ titulo: 'Casa teste', campoInventado: 'x' });
    expect(salvar([v], storage).ok).toBe(true);
    const carregadas = carregar(storage);
    expect(carregadas).toHaveLength(1);
    expect(carregadas[0].anuncio.titulo).toBe('Casa teste');
    expect(carregadas[0].anuncio.campoInventado).toBeUndefined();
  });

  it('dado corrompido no armazenamento degrada para lista vazia', () => {
    const storage = storageFalso();
    storage.setItem(CHAVE, '{json quebrado');
    expect(carregar(storage)).toEqual([]);
    storage.setItem(CHAVE, JSON.stringify([{ sem: 'id' }, null, 42]));
    expect(carregar(storage)).toEqual([]);
  });

  it('exporta e importa de volta', () => {
    const v = novaVerificacao({ titulo: 'Chalé' });
    const resultado = importarJSON(exportarJSON([v]));
    expect(resultado.ok).toBe(true);
    expect(resultado.verificacoes[0].anuncio.titulo).toBe('Chalé');
  });

  it('importação deduplica IDs repetidos (fica a primeira)', () => {
    const v = novaVerificacao({ titulo: 'Primeira' });
    const duplicada = { ...v, anuncio: { ...v.anuncio, titulo: 'Segunda' } };
    const texto = JSON.stringify({ app: 'temporada-segura', versao: 1, verificacoes: [v, duplicada] });
    const resultado = importarJSON(texto);
    expect(resultado.ok).toBe(true);
    expect(resultado.verificacoes).toHaveLength(1);
    expect(resultado.verificacoes[0].anuncio.titulo).toBe('Primeira');
  });

  it('importação recusa arquivo de outro app e JSON inválido', () => {
    expect(importarJSON('{"app":"outro","verificacoes":[]}').ok).toBe(false);
    expect(importarJSON('não é json').ok).toBe(false);
    expect(importarJSON('x'.repeat(2_000_001)).ok).toBe(false);
  });
});
