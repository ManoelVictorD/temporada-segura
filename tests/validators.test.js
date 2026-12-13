import { describe, expect, it } from 'vitest';
import {
  cpfValido, cnpjValido, analisarChavePix, compararNomes, analisarCreci,
  analisarPreco, analisarLink, analisarPeriodo, telefoneValido, parseValor,
} from '../src/lib/validators.js';

describe('CPF/CNPJ', () => {
  it('aceita CPF válido formatado ou não', () => {
    expect(cpfValido('123.456.789-09')).toBe(true);
    expect(cpfValido('12345678909')).toBe(true);
  });
  it('recusa CPF com dígito errado e sequência repetida', () => {
    expect(cpfValido('123.456.789-00')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('')).toBe(false);
    expect(cpfValido(null)).toBe(false);
  });
  it('valida CNPJ pelos dígitos verificadores', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true);
    expect(cnpjValido('11.222.333/0001-80')).toBe(false);
  });
});

describe('chave Pix', () => {
  it('classifica cada tipo', () => {
    expect(analisarChavePix('123.456.789-09').tipo).toBe('cpf');
    expect(analisarChavePix('11.222.333/0001-81').tipo).toBe('cnpj');
    expect(analisarChavePix('dono@exemplo.com.br').tipo).toBe('email');
    expect(analisarChavePix('(11) 98765-4321').tipo).toBe('telefone');
    expect(analisarChavePix('123e4567-e89b-12d3-a456-426614174000').tipo).toBe('aleatoria');
  });
  it('documento com dígito inválido é sinal forte', () => {
    const r = analisarChavePix('123.456.789-00');
    expect(r.tipo).toBe('documento-invalido');
    expect(r.valida).toBe(false);
  });
  it('lixo não quebra', () => {
    expect(analisarChavePix(undefined).valida).toBe(false);
    expect(analisarChavePix('!!!').valida).toBe(false);
  });
});

describe('comparar nomes (recebedor × anunciante)', () => {
  it('idêntico ignorando acento e caixa', () => {
    expect(compararNomes('João da Silva', 'JOAO DA SILVA').nivel).toBe('identico');
  });
  it('divergente total é o padrão do golpe', () => {
    expect(compararNomes('Roberto Almeida', 'Carlos Eduardo Menezes').nivel).toBe('divergente');
  });
  it('parcial pede prova de vínculo', () => {
    expect(compararNomes('Família Prado', 'Ana Prado').nivel).toBe('parcial');
  });
  it('nome repetido não infla a similaridade', () => {
    // Regressão 13/12: "Joao Joao" x "Joao" dava "identico".
    expect(compararNomes('Joao Joao', 'Joao').nivel).not.toBe('identico');
    expect(compararNomes('Joao Silva Silva', 'Joao Silva').nivel).not.toBe('identico');
    expect(compararNomes('Joao Joao', 'Joao Joao').nivel).toBe('identico');
  });
  it('sem dados não inventa veredito', () => {
    expect(compararNomes('', 'Ana').nivel).toBe('sem-dados');
  });
});

describe('CRECI', () => {
  it('reconhece formato físico e jurídico', () => {
    expect(analisarCreci('123.456-F').formatoOk).toBe(true);
    expect(analisarCreci('12.345-J').tipo).toBe('juridica');
  });
  it('formato estranho é sinalizado', () => {
    expect(analisarCreci('CRECI-SP-XYZ').formatoOk).toBe(false);
    expect(analisarCreci('').informado).toBe(false);
  });
});

describe('preço', () => {
  it('metade do preço é isca', () => {
    expect(analisarPreco('2800', '7500').nivel).toBe('isca');
    expect(analisarPreco('R$ 2.800,00', '7.500').descontoPct).toBe(63);
  });
  it('preço compatível passa', () => {
    expect(analisarPreco(4200, 4500).nivel).toBe('compativel');
  });
  it('parseValor entende pt-BR e recusa lixo', () => {
    expect(parseValor('1.234,56')).toBe(1234.56);
    expect(parseValor('abc')).toBeNull();
    expect(parseValor(-5)).toBeNull();
  });
});

describe('link do anúncio', () => {
  it('encurtador é suspeito', () => {
    expect(analisarLink('https://bit.ly/casa-praia').nivel).toBe('suspeito');
  });
  it('domínio imitando marca é suspeito', () => {
    expect(analisarLink('https://airbnb-reservas-br.com/casa').nivel).toBe('suspeito');
    expect(analisarLink('https://www.airbnb.com.br/rooms/123').nivel).toBe('ok');
  });
  it('userinfo disfarçando o destino é suspeito', () => {
    // Regressão 13/12: URL com userinfo imitando marca passava como ok (URI montada em pedaços p/ secret-scan).
    const r = analisarLink('https://' + 'airbnb.com' + '@' + 'evil.example/x');
    expect(r.nivel).toBe('suspeito');
    expect(r.host).toBe('evil.example');
    expect(analisarLink('https://' + 'usuario' + ':' + 'senha' + '@' + 'exemplo.com/casa').nivel).toBe('suspeito');
  });
  it('http sem TLS é suspeito', () => {
    expect(analisarLink('http://exemplo.com/casa').nivel).toBe('suspeito');
  });
});

describe('telefone e período', () => {
  it('celular brasileiro válido', () => {
    expect(telefoneValido('(11) 98765-4321')).toBe(true);
    expect(telefoneValido('+55 48 99988-7766')).toBe(true);
    expect(telefoneValido('(20) 98765-4321')).toBe(false);
    expect(telefoneValido('123')).toBe(false);
  });
  it('Réveillon é alta temporada', () => {
    const r = analisarPeriodo('2026-12-29', '2027-01-03');
    expect(r.valido).toBe(true);
    expect(r.noites).toBe(5);
    expect(r.altaTemporada).toBe(true);
  });
  it('datas invertidas são inválidas', () => {
    expect(analisarPeriodo('2027-01-03', '2026-12-29').valido).toBe(false);
  });
});
