// contract.js — gerador do contrato-modelo de locação por temporada.
//
// O modelo é um ponto de partida em linguagem clara, não substitui
// advogado. Ele existe porque o golpe mora no "depois a gente assina":
// o contrato assinado ANTES do sinal, com endereço, período, valor e
// recebedor nomeados, é uma das travas do checklist.

import { textoSeguro, parseValor, formatarBRL, formatarDocumento, cpfValido, cnpjValido } from './validators.js';

export const CAMPOS_CONTRATO = [
  { id: 'locadorNome', rotulo: 'Nome completo do locador', obrigatorio: true },
  { id: 'locadorDocumento', rotulo: 'CPF ou CNPJ do locador', obrigatorio: true },
  { id: 'locadorEndereco', rotulo: 'Endereço do locador', obrigatorio: false },
  { id: 'locatarioNome', rotulo: 'Nome completo do locatário (você)', obrigatorio: true },
  { id: 'locatarioDocumento', rotulo: 'CPF do locatário', obrigatorio: true },
  { id: 'imovelEndereco', rotulo: 'Endereço completo do imóvel', obrigatorio: true },
  { id: 'imovelDescricao', rotulo: 'Descrição do imóvel (quartos, vagas, mobília)', obrigatorio: false },
  { id: 'entrada', rotulo: 'Data de entrada', obrigatorio: true },
  { id: 'saida', rotulo: 'Data de saída', obrigatorio: true },
  { id: 'valorTotal', rotulo: 'Valor total da locação (R$)', obrigatorio: true },
  { id: 'valorSinal', rotulo: 'Valor do sinal (R$)', obrigatorio: true },
  { id: 'chavePix', rotulo: 'Chave Pix do recebedor', obrigatorio: true },
  { id: 'recebedorNome', rotulo: 'Nome do recebedor do Pix', obrigatorio: true },
  { id: 'hospedes', rotulo: 'Número máximo de hóspedes', obrigatorio: false },
  { id: 'cidadeAssinatura', rotulo: 'Cidade da assinatura', obrigatorio: false },
];

export function normalizarContrato(bruto) {
  const saida = {};
  const fonte = bruto && typeof bruto === 'object' ? bruto : {};
  for (const campo of CAMPOS_CONTRATO) {
    saida[campo.id] = textoSeguro(fonte[campo.id], 300).trim();
  }
  return saida;
}

function dataBR(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '____/____/________');
}

export function validarContrato(bruto) {
  const c = normalizarContrato(bruto);
  const faltando = CAMPOS_CONTRATO
    .filter((campo) => campo.obrigatorio && !c[campo.id])
    .map((campo) => campo.rotulo);
  const avisos = [];
  const docLocador = c.locadorDocumento.replace(/\D/g, '');
  if (docLocador && !cpfValido(docLocador) && !cnpjValido(docLocador)) {
    avisos.push('O CPF/CNPJ do locador não fecha nos dígitos verificadores — confira antes de assinar.');
  }
  const docLocatario = c.locatarioDocumento.replace(/\D/g, '');
  if (docLocatario && !cpfValido(docLocatario)) {
    avisos.push('O CPF do locatário não fecha nos dígitos verificadores.');
  }
  const total = parseValor(c.valorTotal);
  const sinal = parseValor(c.valorSinal);
  if (total !== null && sinal !== null && sinal > total) {
    avisos.push('O sinal é maior que o valor total — confira os valores.');
  }
  if (total !== null && sinal !== null && total > 0 && sinal / total > 0.5) {
    avisos.push(`O sinal é ${Math.round((sinal / total) * 100)}% do total. Acima de 50% antecipado fora de plataforma é sinal de alerta.`);
  }
  if (c.recebedorNome && c.locadorNome
    && c.recebedorNome.toLowerCase() !== c.locadorNome.toLowerCase()) {
    avisos.push('O recebedor do Pix não é o locador nomeado no contrato. Isso precisa de explicação documentada antes do pagamento.');
  }
  return { faltando, avisos, completo: faltando.length === 0 };
}

export function gerarContrato(bruto) {
  const c = normalizarContrato(bruto);
  const total = parseValor(c.valorTotal);
  const sinal = parseValor(c.valorSinal);
  const restante = total !== null && sinal !== null ? Math.max(0, total - sinal) : null;
  const v = (valor, marcador) => (valor ? valor : marcador);

  const linhas = [
    'CONTRATO DE LOCAÇÃO POR TEMPORADA',
    '',
    `LOCADOR: ${v(c.locadorNome, '________________________________')}, CPF/CNPJ ${v(formatarDocumento(c.locadorDocumento), '________________')}${c.locadorEndereco ? `, residente em ${c.locadorEndereco}` : ''}.`,
    '',
    `LOCATÁRIO: ${v(c.locatarioNome, '________________________________')}, CPF ${v(formatarDocumento(c.locatarioDocumento), '________________')}.`,
    '',
    'As partes celebram o presente contrato de locação por temporada, nos termos da Lei nº 8.245/1991 (art. 48 e seguintes), mediante as cláusulas abaixo.',
    '',
    '1. DO IMÓVEL',
    `O imóvel locado fica em ${v(c.imovelEndereco, '________________________________________')}${c.imovelDescricao ? `, descrito como: ${c.imovelDescricao}` : ''}. O locador declara ser proprietário do imóvel ou ter autorização expressa do proprietário para locá-lo por temporada.`,
    '',
    '2. DO PERÍODO',
    `A locação vai de ${dataBR(c.entrada)} (entrada a partir das 14h) a ${dataBR(c.saida)} (saída até as 11h), salvo horário diverso combinado por escrito.${c.hospedes ? ` Ocupação máxima: ${c.hospedes} hóspedes.` : ''}`,
    '',
    '3. DO VALOR E DO PAGAMENTO',
    `Valor total: ${total !== null ? formatarBRL(total) : 'R$ ____________'}. Sinal de ${sinal !== null ? formatarBRL(sinal) : 'R$ ____________'}, pago via Pix para a chave ${v(c.chavePix, '________________')}, em nome de ${v(c.recebedorNome, '________________________________')}, após a assinatura deste contrato. O restante${restante !== null ? ` de ${formatarBRL(restante)}` : ''} será pago na entrega das chaves, pelo mesmo meio, mediante recibo.`,
    '',
    '4. DA ENTREGA E DA DEVOLUÇÃO',
    'Na entrada, as partes conferem o estado do imóvel e dos bens móveis (fotos datadas valem como registro). Na saída, o imóvel é devolvido nas mesmas condições, ressalvado o desgaste natural. Danos comprovados serão ressarcidos pelo locatário mediante orçamento.',
    '',
    '5. DO CANCELAMENTO',
    'Cancelamento pelo locatário com 15 dias ou mais de antecedência: devolução integral do sinal em até 5 dias úteis. Com menos de 15 dias: devolução de 50% do sinal. Cancelamento pelo locador, por qualquer motivo: devolução integral de todos os valores pagos, em até 5 dias úteis, acrescida de multa de 20% sobre o valor total.',
    '',
    '6. DAS OBRIGAÇÕES',
    'O locatário respeitará as regras do condomínio e a lei do silêncio, não sublocará o imóvel e não excederá a ocupação combinada. O locador garante o uso pacífico do imóvel durante todo o período e o funcionamento dos itens anunciados.',
    '',
    '7. DO FORO',
    `Fica eleito o foro da comarca de ${v(c.cidadeAssinatura, '________________')} para dirimir qualquer dúvida deste contrato.`,
    '',
    `${v(c.cidadeAssinatura, '________________')}, ${dataBR(new Date().toISOString().slice(0, 10))}.`,
    '',
    '',
    '________________________________________',
    `${v(c.locadorNome, 'LOCADOR')}`,
    '',
    '',
    '________________________________________',
    `${v(c.locatarioNome, 'LOCATÁRIO')}`,
    '',
    'Assinatura eletrônica pelo gov.br (gratuita) tem validade jurídica e dispensa reconhecimento de firma.',
  ];
  return linhas.join('\n');
}
