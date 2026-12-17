// report.js — sinais automáticos e relatório da verificação.
//
// Os sinais cruzam os dados digitados (preço, recebedor, chave Pix, link,
// CRECI, período) e viram pontos de risco + explicação em linguagem
// direta. O relatório é o texto que a pessoa guarda ou manda para a
// família antes de pagar — sem dado sensível além do que ela digitou.

import { GRUPOS, calcularVeredito } from './checklist.js';
import {
  analisarPreco, analisarChavePix, compararNomes, analisarLink,
  analisarCreci, analisarPeriodo, telefoneValido,
} from './validators.js';

/** @param {any} [anuncioBruto] dados digitados, validados em tempo de execução */
export function sinaisAutomaticos(anuncioBruto = {}) {
  const anuncio = anuncioBruto && typeof anuncioBruto === 'object' ? anuncioBruto : {};
  const sinais = [];
  const preco = analisarPreco(anuncio.precoAnunciado, anuncio.precoReferencia);
  if (preco.nivel === 'isca') sinais.push({ id: 'preco-isca', pontos: 25, titulo: 'Preço-isca', detalhe: preco.motivo });
  else if (preco.nivel === 'suspeito') sinais.push({ id: 'preco-suspeito', pontos: 15, titulo: 'Preço bem abaixo da referência', detalhe: preco.motivo });
  else if (preco.nivel === 'atencao') sinais.push({ id: 'preco-atencao', pontos: 6, titulo: 'Preço abaixo da referência', detalhe: preco.motivo });

  const nomes = compararNomes(anuncio.anunciante, anuncio.recebedor);
  if (nomes.nivel === 'divergente') sinais.push({ id: 'recebedor-divergente', pontos: 30, titulo: 'Recebedor do Pix não é o anunciante', detalhe: nomes.motivo });
  else if (nomes.nivel === 'fraco') sinais.push({ id: 'recebedor-fraco', pontos: 18, titulo: 'Recebedor quase não confere', detalhe: nomes.motivo });
  else if (nomes.nivel === 'parcial') sinais.push({ id: 'recebedor-parcial', pontos: 8, titulo: 'Recebedor parecido, não idêntico', detalhe: nomes.motivo });

  const chave = analisarChavePix(anuncio.chavePix);
  if (chave.tipo === 'documento-invalido' || chave.tipo === 'desconhecida') {
    sinais.push({ id: 'chave-invalida', pontos: 20, titulo: 'Chave Pix inválida', detalhe: chave.motivo });
  } else if (chave.tipo === 'aleatoria') {
    sinais.push({ id: 'chave-aleatoria', pontos: 8, titulo: 'Chave Pix aleatória', detalhe: chave.motivo });
  }

  const link = analisarLink(anuncio.link);
  if (link.nivel === 'suspeito') sinais.push({ id: 'link-suspeito', pontos: 15, titulo: 'Link do anúncio suspeito', detalhe: link.motivo });

  const creci = analisarCreci(anuncio.creci);
  if (creci.informado && !creci.formatoOk) {
    sinais.push({ id: 'creci-formato', pontos: 10, titulo: 'CRECI em formato não reconhecido', detalhe: creci.motivo });
  }

  if (anuncio.telefone && !telefoneValido(anuncio.telefone)) {
    sinais.push({ id: 'telefone-invalido', pontos: 6, titulo: 'Telefone em formato inválido', detalhe: 'O telefone informado não é um número brasileiro válido (DDD + número). Confira se não é número descartável ou de outro país.' });
  }

  const periodo = analisarPeriodo(anuncio.entrada, anuncio.saida);
  if (periodo.valido && periodo.altaTemporada && preco.nivel !== 'compativel' && preco.nivel !== 'sem-dados') {
    sinais.push({ id: 'alta-temporada-barata', pontos: 10, titulo: 'Alta temporada com preço baixo', detalhe: periodo.motivo });
  }

  return sinais;
}

const ROTULO_STATUS = { ok: 'CONFIRMADO', alerta: 'ALERTA', pendente: 'NÃO VERIFICADO', na: 'NÃO SE APLICA' };

/** @param {any} verificacao verificação salva, validada em tempo de execução */
export function gerarRelatorio(verificacao) {
  const anuncio = verificacao?.anuncio ?? {};
  const respostas = verificacao?.respostas ?? {};
  const sinais = sinaisAutomaticos(anuncio);
  const veredito = calcularVeredito(respostas, sinais);
  const linhas = [
    'TEMPORADA SEGURA — RELATÓRIO DE VERIFICAÇÃO',
    `Anúncio: ${anuncio.titulo || '(sem título)'}`,
    anuncio.cidade ? `Cidade/bairro: ${anuncio.cidade}` : null,
    anuncio.link ? `Link: ${anuncio.link}` : null,
    anuncio.anunciante ? `Anunciante: ${anuncio.anunciante}` : null,
    anuncio.recebedor ? `Recebedor do Pix: ${anuncio.recebedor}` : null,
    '',
    `VEREDITO: ${veredito.rotulo} (risco ${veredito.risco}/100, ${veredito.cobertura}% do checklist verificado)`,
    veredito.explicacao,
    '',
  ].filter((l) => l !== null);

  if (sinais.length > 0) {
    linhas.push('SINAIS AUTOMÁTICOS:');
    for (const s of sinais) linhas.push(`- ${s.titulo}: ${s.detalhe}`);
    linhas.push('');
  }

  for (const grupo of GRUPOS) {
    linhas.push(grupo.titulo.toUpperCase());
    for (const item of grupo.itens) {
      const r = respostas[item.id];
      const status = ROTULO_STATUS[r?.status ?? 'pendente'];
      linhas.push(`[${status}] ${item.titulo}${item.critico ? ' (crítico)' : ''}`);
      if (r?.nota) linhas.push(`    Nota: ${r.nota}`);
    }
    linhas.push('');
  }

  linhas.push('Gerado localmente pelo Temporada Segura. Nenhum dado saiu do aparelho.');
  return linhas.join('\n');
}
