// checklist.js — o coração do Temporada Segura: o checklist anti-golpe
// e o motor de veredito de risco.
//
// Princípio: o veredito NUNCA declara "seguro" com item crítico sem
// verificar ou em alerta. Item crítico em alerta trava o veredito em
// "não pague", não importa o resto — é a falha fechada aplicada a
// dinheiro: na dúvida, o sinal não sai da conta.

import { textoSeguro } from './validators.js';

export const STATUS = ['pendente', 'ok', 'alerta', 'na'];

export const GRUPOS = [
  {
    id: 'fotos',
    titulo: 'Fotos e anúncio',
    resumo: 'A foto bonita é a isca. Prove que a casa existe e é daquela pessoa.',
    itens: [
      {
        id: 'busca-reversa',
        titulo: 'Busca reversa das fotos não achou o imóvel em outro anúncio',
        como: 'Salve 2 ou 3 fotos do anúncio e pesquise no Google Lens (lens.google.com) ou no TinEye. Se a mesma foto aparece em outra cidade, em site de hotel ou em anúncio com outro dono, é golpe.',
        peso: 3,
        critico: true,
      },
      {
        id: 'anuncio-duplicado',
        titulo: 'Não existe o mesmo imóvel anunciado por outra pessoa/preço',
        como: 'Pesquise o nome do condomínio, o endereço e trechos da descrição entre aspas. Golpista copia anúncio legítimo e republica mais barato com o telefone dele.',
        peso: 3,
        critico: true,
      },
      {
        id: 'fotos-atuais',
        titulo: 'O anunciante mandou foto/vídeo atual, feito para você',
        como: 'Peça uma foto nova com um papel escrito com a data de hoje e o seu nome, ou vídeo curto abrindo a porta. Quem é dono faz em minutos; golpista só tem as fotos roubadas.',
        peso: 2,
        critico: false,
      },
      {
        id: 'historico-anuncio',
        titulo: 'O perfil/anúncio tem histórico (avaliações, tempo de conta)',
        como: 'Conta criada neste mês, sem avaliação e com vários imóveis "de temporada" em cidades diferentes é padrão de quadrilha. Avaliações antigas e respondidas pesam a favor.',
        peso: 1,
        critico: false,
      },
    ],
  },
  {
    id: 'endereco',
    titulo: 'Endereço e imóvel',
    resumo: 'Sem endereço exato não há contrato — e sem contrato não há sinal.',
    itens: [
      {
        id: 'endereco-completo',
        titulo: 'Endereço completo recebido (rua, número, unidade, CEP)',
        como: '"Fica perto da praia, passo o endereço depois do sinal" é a frase do golpe. Endereço completo vem antes de qualquer pagamento e entra no contrato.',
        peso: 3,
        critico: true,
      },
      {
        id: 'mapa-confere',
        titulo: 'Mapa/Street View confere com as fotos (fachada, rua, entorno)',
        como: 'Abra o endereço no mapa e compare a fachada, a rua e os prédios vizinhos com as fotos do anúncio. Divergência de fachada = foto de outro imóvel.',
        peso: 2,
        critico: false,
      },
      {
        id: 'portaria-confirma',
        titulo: 'Portaria/condomínio ou vizinho confirma que o imóvel é de temporada',
        como: 'Ligue para a portaria ou administração do condomínio (número que você achou, não o que o anunciante passou) e pergunte se a unidade aluga por temporada e quem é o responsável.',
        peso: 2,
        critico: false,
      },
      {
        id: 'video-ao-vivo',
        titulo: 'Videochamada ao vivo de dentro do imóvel (ou visita)',
        como: 'Chamada de vídeo ao vivo, com a pessoa mostrando a rua pela janela e um cômodo que você escolher na hora. Vídeo gravado não vale — pode ser do anúncio original.',
        peso: 3,
        critico: true,
      },
    ],
  },
  {
    id: 'identidade',
    titulo: 'Identidade e CRECI',
    resumo: 'Você precisa saber com quem está contratando — nome, documento e registro.',
    itens: [
      {
        id: 'documento-locador',
        titulo: 'Documento do locador recebido e nome confere com o contrato',
        como: 'Foto do RG/CNH ou, para empresa, CNPJ com razão social consultável. O nome do documento, do contrato e do recebedor do Pix têm que ser o mesmo.',
        peso: 2,
        critico: false,
      },
      {
        id: 'creci-conferido',
        titulo: 'CRECI conferido no site do conselho do estado (se for corretor)',
        como: 'Corretor e imobiliária são obrigados a ter CRECI. Confira nome e número no site do CRECI do estado do imóvel — número inventado não aparece lá.',
        peso: 2,
        critico: false,
      },
      {
        id: 'telefone-antigo',
        titulo: 'Telefone/WhatsApp tem histórico e não é número descartável',
        como: 'Pesquise o número entre aspas: ele aparece em denúncias, em vários anúncios de cidades diferentes ou em sites de golpe? Foto de perfil e status também contam.',
        peso: 1,
        critico: false,
      },
    ],
  },
  {
    id: 'contrato',
    titulo: 'Contrato',
    resumo: 'Contrato assinado antes do sinal, com os dados certos dentro.',
    itens: [
      {
        id: 'contrato-antes',
        titulo: 'Contrato assinado ANTES de qualquer pagamento',
        como: 'Use o contrato-modelo deste app ou o da plataforma. Assinatura eletrônica pelo gov.br é gratuita e tem validade jurídica. "Assina quando chegar" = sem garantia nenhuma.',
        peso: 3,
        critico: true,
      },
      {
        id: 'contrato-dados',
        titulo: 'Contrato traz endereço, período, valor total, sinal e quem recebe',
        como: 'Confira se o contrato nomeia o imóvel exato, as datas, o valor total, quanto é o sinal, a chave Pix e o nome do recebedor. Contrato genérico sem esses dados não protege.',
        peso: 2,
        critico: false,
      },
      {
        id: 'cancelamento',
        titulo: 'Regra de cancelamento e devolução do sinal está escrita',
        como: 'O que acontece se você cancelar? E se o locador cancelar? Prazo e percentual de devolução precisam estar no contrato, não na conversa.',
        peso: 1,
        critico: false,
      },
    ],
  },
  {
    id: 'pix',
    titulo: 'Pagamento e Pix',
    resumo: 'O momento em que o golpe se consuma. Aqui não se negocia.',
    itens: [
      {
        id: 'recebedor-confere',
        titulo: 'Nome do recebedor do Pix é o locador do contrato',
        como: 'Na tela de confirmação do banco, o nome do recebedor tem que ser o do locador (ou da imobiliária do contrato). Nome de terceiro, "primo", "sócio" ou empresa desconhecida: não pague.',
        peso: 3,
        critico: true,
      },
      {
        id: 'sinal-parcial',
        titulo: 'Sinal é parcial (não o valor total antecipado)',
        como: 'O padrão legítimo é sinal de 30% a 50% e o restante na entrega das chaves. Exigência de 100% antecipado, fora de plataforma com garantia, é sinal de golpe.',
        peso: 2,
        critico: false,
      },
      {
        id: 'dentro-plataforma',
        titulo: 'Pagamento dentro da plataforma (quando o anúncio é de plataforma)',
        como: 'Se o anúncio está no Airbnb/Booking e o "dono" pede para fechar por fora "para economizar a taxa", você perde a garantia da plataforma — é exatamente o que o golpista quer.',
        peso: 2,
        critico: false,
      },
      {
        id: 'comprovante-recibo',
        titulo: 'Recibo do sinal combinado, com nome e documento de quem recebeu',
        como: 'Depois de pagar, exija recibo (pode ser cláusula no contrato ou documento assinado). Comprovante do Pix sozinho não diz para que foi o dinheiro.',
        peso: 1,
        critico: false,
      },
    ],
  },
  {
    id: 'pressao',
    titulo: 'Preço e pressão',
    resumo: 'Urgência fabricada é a ferramenta do golpista.',
    itens: [
      {
        id: 'preco-compativel',
        titulo: 'Preço compatível com imóveis parecidos na região e na data',
        como: 'Compare com 3 anúncios semelhantes nas mesmas datas. Réveillon a preço de baixa temporada não existe — se existe, a casa não.',
        peso: 3,
        critico: true,
      },
      {
        id: 'sem-pressao',
        titulo: 'Sem pressão por decisão imediata ("outro interessado pagando")',
        como: '"Tem outra família fechando agora, manda o sinal em 30 minutos" é roteiro. Locador legítimo espera você conferir o básico.',
        peso: 2,
        critico: false,
      },
      {
        id: 'conversa-registrada',
        titulo: 'Conversa registrada (prints salvos fora do WhatsApp)',
        como: 'Salve prints do anúncio, do perfil e da conversa. Se der problema, é a sua prova para o banco, para a plataforma e para o boletim de ocorrência.',
        peso: 1,
        critico: false,
      },
    ],
  },
];

export const ITENS = GRUPOS.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.id })));
const POR_ID = new Map(ITENS.map((i) => [i.id, i]));

export function itemPorId(id) {
  return POR_ID.get(id) ?? null;
}

// Normaliza o mapa de respostas: só ids conhecidos, só status válidos,
// nota com teto. Qualquer coisa fora disso é descartada (A9/A10).
export function normalizarRespostas(bruto) {
  const saida = {};
  if (!bruto || typeof bruto !== 'object') return saida;
  for (const item of ITENS) {
    const r = bruto[item.id];
    if (!r || typeof r !== 'object') continue;
    const status = STATUS.includes(r.status) ? r.status : 'pendente';
    saida[item.id] = { status, nota: textoSeguro(r.nota, 300) };
  }
  return saida;
}

// Sinais automáticos derivados dos dados digitados (preço, recebedor,
// chave, link). Cada sinal tem pontos de risco e explicação própria.
export function pontosDosSinais(sinais) {
  if (!Array.isArray(sinais)) return 0;
  return sinais.reduce((soma, s) => soma + (Number.isFinite(s?.pontos) ? Math.max(0, Math.min(40, s.pontos)) : 0), 0);
}

// Motor de veredito.
// risco 0–100: alerta pesa o peso cheio, pendente pesa 45% do peso
// (não verificar também é risco), ok pesa 0, "não se aplica" sai da conta.
// Sinais automáticos somam pontos por cima, com teto de 100.
// Travas: item crítico em alerta → "nao-pague"; item crítico pendente
// → no máximo "cautela" (nunca "pode avançar").
export function calcularVeredito(respostasBrutas, sinais = []) {
  const respostas = normalizarRespostas(respostasBrutas);
  let pesoTotal = 0;
  let pesoRisco = 0;
  let verificados = 0;
  let aplicaveis = 0;
  const criticosAlerta = [];
  const criticosPendentes = [];
  const alertas = [];
  const pendentes = [];

  for (const item of ITENS) {
    const status = respostas[item.id]?.status ?? 'pendente';
    if (status === 'na') continue;
    aplicaveis += 1;
    pesoTotal += item.peso;
    if (status === 'ok') {
      verificados += 1;
    } else if (status === 'alerta') {
      verificados += 1;
      pesoRisco += item.peso;
      alertas.push(item);
      if (item.critico) criticosAlerta.push(item);
    } else {
      pesoRisco += item.peso * 0.45;
      pendentes.push(item);
      if (item.critico) criticosPendentes.push(item);
    }
  }

  const base = pesoTotal > 0 ? (pesoRisco / pesoTotal) * 100 : 100;
  const risco = Math.min(100, Math.round(base + pontosDosSinais(sinais)));
  const cobertura = aplicaveis > 0 ? Math.round((verificados / aplicaveis) * 100) : 0;

  let nivel;
  if (criticosAlerta.length > 0 || risco >= 70) nivel = 'nao-pague';
  else if (risco >= 45) nivel = 'alto-risco';
  else if (risco >= 20 || criticosPendentes.length > 0 || cobertura < 100) nivel = 'cautela';
  else nivel = 'pode-avancar';

  const rotulos = {
    'nao-pague': 'Não pague',
    'alto-risco': 'Risco alto',
    cautela: 'Cautela — falta verificar',
    'pode-avancar': 'Pode avançar',
  };
  const explicacoes = {
    'nao-pague': criticosAlerta.length > 0
      ? `Item crítico em alerta: ${criticosAlerta.map((i) => i.titulo).join('; ')}. Isso é o padrão do golpe — não envie sinal nenhum.`
      : 'O conjunto de sinais é o padrão do golpe de temporada. Não envie sinal nenhum.',
    'alto-risco': 'Muitos sinais de alerta juntos. Só avance se cada alerta tiver explicação comprovada por documento — promessa na conversa não conta.',
    cautela: criticosPendentes.length > 0
      ? `Ainda falta verificar item crítico: ${criticosPendentes.map((i) => i.titulo).join('; ')}. Sem isso, não há como liberar o sinal.`
      : 'Quase lá: termine as verificações pendentes antes de pagar qualquer valor.',
    'pode-avancar': 'Checklist completo sem alertas. Pague só o sinal combinado, dentro do contrato assinado, e guarde o recibo.',
  };

  return {
    nivel,
    rotulo: rotulos[nivel],
    explicacao: explicacoes[nivel],
    risco,
    cobertura,
    verificados,
    aplicaveis,
    criticosAlerta: criticosAlerta.map((i) => i.id),
    criticosPendentes: criticosPendentes.map((i) => i.id),
    alertas: alertas.map((i) => i.id),
    pendentes: pendentes.map((i) => i.id),
  };
}
