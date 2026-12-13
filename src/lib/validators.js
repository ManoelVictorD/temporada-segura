// validators.js — validações puras do Temporada Segura.
//
// Tudo aqui é função pura, sem DOM e sem rede: recebe dado não confiável
// (o que a pessoa digitou a partir do anúncio e da conversa com o
// "locador") e devolve um veredito estruturado. Nenhuma função lança
// exceção por dado ruim — entrada inválida vira resultado "inválido"
// com o motivo, nunca crash (baseline A9/A10).

const MAX_TEXTO = 500;

export function textoSeguro(valor, max = MAX_TEXTO) {
  if (typeof valor !== 'string') return '';
  // Remove caracteres de controle (exceto \n e \t) e corta no teto.
  return valor.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, max);
}

export function soDigitos(valor) {
  return typeof valor === 'string' ? valor.replace(/\D/g, '').slice(0, 32) : '';
}

// ---------- CPF / CNPJ (dígitos verificadores) ----------

export function cpfValido(valor) {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const pos of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < pos; i += 1) soma += Number(d[i]) * (pos + 1 - i);
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(d[pos])) return false;
  }
  return true;
}

export function cnpjValido(valor) {
  const d = soDigitos(valor);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const pesos = (n) => Array.from({ length: n }, (_, i) => ((n - i + 7) % 8) + 2);
  for (const pos of [12, 13]) {
    const p = pesos(pos);
    let soma = 0;
    for (let i = 0; i < pos; i += 1) soma += Number(d[i]) * p[i];
    const resto = soma % 11;
    const digito = resto < 2 ? 0 : 11 - resto;
    if (digito !== Number(d[pos])) return false;
  }
  return true;
}

export function formatarDocumento(valor) {
  const d = soDigitos(valor);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return textoSeguro(valor, 32);
}

// ---------- Chave Pix ----------

// Classifica a chave Pix e valida o formato de cada tipo. Chave aleatória
// (UUID) e e-mail/telefone de terceiro são o padrão clássico do golpe:
// o recebedor não tem relação visível com o anunciante.
export function analisarChavePix(valor) {
  const bruto = textoSeguro(valor, 200).trim();
  if (!bruto) return { tipo: 'vazia', valida: false, motivo: 'Nenhuma chave informada.' };
  const d = soDigitos(bruto);
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bruto)) {
    return { tipo: 'aleatoria', valida: true, motivo: 'Chave aleatória: não revela quem recebe. Confira o nome do recebedor na tela do banco antes de confirmar.' };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(bruto)) {
    return { tipo: 'email', valida: true, motivo: 'Chave e-mail: confira se o recebedor exibido pelo banco é o locador do contrato.' };
  }
  if (d.length === 11 && cpfValido(d)) {
    return { tipo: 'cpf', valida: true, motivo: 'Chave CPF com dígitos válidos. O CPF tem que ser o do locador do contrato.' };
  }
  if (d.length === 14 && cnpjValido(d)) {
    return { tipo: 'cnpj', valida: true, motivo: 'Chave CNPJ com dígitos válidos. Confira a razão social do recebedor no banco.' };
  }
  if ((d.length === 11 || d.length === 13) && telefoneValido(bruto)) {
    return { tipo: 'telefone', valida: true, motivo: 'Chave telefone: tem que ser o mesmo número com quem você negocia.' };
  }
  if (d.length === 11 || d.length === 14) {
    return { tipo: 'documento-invalido', valida: false, motivo: 'Parece CPF/CNPJ, mas os dígitos verificadores não fecham — sinal forte de golpe ou de erro de digitação.' };
  }
  return { tipo: 'desconhecida', valida: false, motivo: 'Formato de chave Pix não reconhecido. Não pague até entender quem recebe.' };
}

// ---------- Telefone ----------

const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68,
  69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95,
  96, 97, 98, 99,
]);

export function telefoneValido(valor) {
  let d = soDigitos(valor);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return false;
  if (!DDDS.has(Number(d.slice(0, 2)))) return false;
  // Celular brasileiro: 11 dígitos com o 9 na frente do número.
  if (d.length === 11 && d[2] !== '9') return false;
  return true;
}

// ---------- Nome do recebedor × nome do anunciante ----------

function normalizarNome(nome) {
  return textoSeguro(nome, 200)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 1 && !['de', 'da', 'do', 'das', 'dos', 'e'].includes(p));
}

// Compara o nome que o banco mostra como recebedor do Pix com o nome do
// anunciante/locador. Divergência total é o sinal mais forte do golpe:
// o dinheiro vai para um laranja ou para o próprio golpista com outro nome.
export function compararNomes(anunciante, recebedor) {
  const a = normalizarNome(anunciante);
  const b = normalizarNome(recebedor);
  if (a.length === 0 || b.length === 0) {
    return { nivel: 'sem-dados', similaridade: 0, motivo: 'Informe o nome do anunciante e o nome do recebedor que o banco mostra.' };
  }
  // Multiconjunto: nome repetido só conta até o número de vezes que
  // aparece no outro nome — "Joao Joao" x "Joao" não vira "idêntico".
  const contagemB = new Map();
  for (const parte of b) contagemB.set(parte, (contagemB.get(parte) ?? 0) + 1);
  let comuns = 0;
  for (const parte of a) {
    const restante = contagemB.get(parte) ?? 0;
    if (restante > 0) { comuns += 1; contagemB.set(parte, restante - 1); }
  }
  const similaridade = comuns / Math.max(a.length, b.length);
  if (similaridade >= 0.99) return { nivel: 'identico', similaridade, motivo: 'Recebedor e anunciante são a mesma pessoa.' };
  if (similaridade >= 0.5) return { nivel: 'parcial', similaridade, motivo: 'Nomes parecidos, mas não idênticos. Peça documento que comprove que é a mesma pessoa (nome de casado, empresa do locador etc.).' };
  if (comuns > 0) return { nivel: 'fraco', similaridade, motivo: 'Só um nome em comum. Trate como divergência até provarem o vínculo.' };
  return { nivel: 'divergente', similaridade: 0, motivo: 'O recebedor do Pix NÃO é o anunciante. É o padrão clássico do golpe de temporada: não pague.' };
}

// ---------- CRECI ----------

// CRECI é estadual: formato comum "123.456-F" (pessoa física) ou
// "12.345-J" (jurídica), com a UF do conselho. Não há consulta pública
// única nacional — o app orienta a conferir no CRECI do estado.
export function analisarCreci(valor) {
  const bruto = textoSeguro(valor, 40).trim().toUpperCase();
  if (!bruto) return { informado: false, formatoOk: false, motivo: 'Nenhum CRECI informado. Se quem anuncia é corretor ou imobiliária, o CRECI é obrigatório por lei.' };
  const m = bruto.match(/^(\d{1,3}(?:\.\d{3})*|\d{3,7})\s*-?\s*([FJ])?\b/);
  const digitos = soDigitos(bruto);
  if (!m || digitos.length < 3 || digitos.length > 7) {
    return { informado: true, formatoOk: false, motivo: 'Formato de CRECI não reconhecido. Peça o número completo, com a UF, e confira no site do CRECI do estado.' };
  }
  return {
    informado: true,
    formatoOk: true,
    tipo: m[2] === 'J' ? 'juridica' : m[2] === 'F' ? 'fisica' : 'nao-declarado',
    motivo: 'Formato plausível. Formato não prova nada: confira o nome do corretor no site do CRECI do estado do imóvel.',
  };
}

// ---------- Preço ----------

export function parseValor(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor >= 0 ? valor : null;
  if (typeof valor !== 'string') return null;
  const limpo = valor.replace(/[R$\s]/g, '');
  // Só formato monetário: dígitos com separadores de milhar/decimal.
  // Sem isto, Number() aceita hexadecimal ("0x10" → 16), binário,
  // octal e expoente ("1e3" → 1000) como se fossem preço.
  if (!/^(?:\d+(?:[.,]\d+)*|[.,]\d+)$/.test(limpo)) return null;
  // pt-BR: 1.234,56 → 1234.56 ; também aceita 1234.56
  // "7.500" sem vírgula é milhar pt-BR, não decimal; "1234.56" é decimal.
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(limpo)
      ? limpo.replace(/\./g, '')
      : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? n : null;
}

export function formatarBRL(valor) {
  const n = typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Preço muito abaixo da referência da região na mesma data é a isca do
// golpe: a casa "boa demais" para o Réveillon não existe.
export function analisarPreco(anunciado, referencia) {
  const a = parseValor(anunciado);
  const r = parseValor(referencia);
  if (a === null || r === null || r === 0) {
    return { nivel: 'sem-dados', descontoPct: null, motivo: 'Informe o preço anunciado e o preço típico de imóveis parecidos na região, nas mesmas datas.' };
  }
  const descontoPct = Math.round((1 - a / r) * 100);
  if (descontoPct >= 50) return { nivel: 'isca', descontoPct, motivo: `Preço ${descontoPct}% abaixo da referência. Desconto assim em alta temporada é isca, não oportunidade.` };
  if (descontoPct >= 30) return { nivel: 'suspeito', descontoPct, motivo: `Preço ${descontoPct}% abaixo da referência. Exige verificação redobrada antes de qualquer sinal.` };
  if (descontoPct >= 15) return { nivel: 'atencao', descontoPct, motivo: `Preço ${descontoPct}% abaixo da referência. Pode ser promoção legítima — confirme o resto do checklist.` };
  return { nivel: 'compativel', descontoPct, motivo: 'Preço compatível com a referência da região.' };
}

// ---------- Link do anúncio ----------

const ENCURTADORES = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'cutt.ly', 'rebrand.ly', 'is.gd', 's.id', 'encurtador.dev'];
const MARCAS = ['airbnb', 'booking', 'quintoandar', 'zapimoveis', 'vivareal', 'olx', 'decolar', 'hoteis'];

export function analisarLink(valor) {
  const bruto = textoSeguro(valor, 500).trim();
  if (!bruto) return { nivel: 'sem-dados', motivo: 'Nenhum link informado.' };
  let url;
  try {
    url = new URL(bruto.includes('://') ? bruto : `https://${bruto}`);
  } catch {
    return { nivel: 'invalido', motivo: 'Link não reconhecido como endereço válido.' };
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { nivel: 'suspeito', host, motivo: 'Link com esquema diferente de http/https (ex.: javascript:, data:) — nunca abra um link assim de anúncio.' };
  }
  if (url.username || url.password) {
    // Disfarce clássico: "https://airbnb.com@evil.example" parece a
    // marca, mas o destino real é o host depois do @.
    return { nivel: 'suspeito', host, motivo: `O link esconde o destino atrás de um "@": o site real é "${host}", não o nome antes do @. Nunca pague por um link assim.` };
  }
  if (url.protocol === 'http:') {
    return { nivel: 'suspeito', host, motivo: 'Link sem HTTPS. Plataforma séria de hospedagem não usa link assim.' };
  }
  if (ENCURTADORES.some((e) => host === e || host.endsWith(`.${e}`))) {
    return { nivel: 'suspeito', host, motivo: 'Link encurtado esconde o destino real. Peça o link direto do anúncio na plataforma.' };
  }
  if (host.includes('xn--')) {
    return { nivel: 'suspeito', host, motivo: 'Domínio com punycode (xn--): pode imitar visualmente uma marca conhecida.' };
  }
  for (const marca of MARCAS) {
    const oficial = host === `${marca}.com` || host === `${marca}.com.br` || host.endsWith(`.${marca}.com`) || host.endsWith(`.${marca}.com.br`);
    if (host.includes(marca) && !oficial) {
      return { nivel: 'suspeito', host, motivo: `O domínio cita "${marca}", mas não é o site oficial — padrão de página falsa para colher pagamento.` };
    }
  }
  return { nivel: 'ok', host, motivo: 'Domínio sem sinais óbvios de imitação. Isso não valida o anúncio — só o endereço.' };
}

// ---------- Período ----------

// Data ISO real: Date.parse rola data inexistente para o mês seguinte
// ("2026-02-30" vira 2 de março), então os componentes têm que conferir
// com a data construída — 30 de fevereiro não é período válido.
function parseDataReal(valor) {
  const texto = textoSeguro(valor, 32).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return NaN;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia, 12));
  data.setUTCFullYear(ano); // anos 0–99 não viram 19xx
  const confere = data.getUTCFullYear() === ano
    && data.getUTCMonth() === mes - 1
    && data.getUTCDate() === dia;
  return confere ? data.getTime() : NaN;
}

export function analisarPeriodo(entrada, saida) {
  const ini = parseDataReal(entrada);
  const fim = parseDataReal(saida);
  if (!Number.isFinite(ini) || !Number.isFinite(fim)) {
    return { valido: false, noites: null, altaTemporada: false, motivo: 'Informe as datas de entrada e saída.' };
  }
  const noites = Math.round((fim - ini) / 86_400_000);
  if (noites <= 0) return { valido: false, noites, altaTemporada: false, motivo: 'A saída precisa ser depois da entrada.' };
  if (noites > 365) return { valido: false, noites, altaTemporada: false, motivo: 'Período maior que um ano não é aluguel de temporada.' };
  const mesIni = new Date(ini).getUTCMonth() + 1;
  const diaIni = new Date(ini).getUTCDate();
  const mesFim = new Date(fim).getUTCMonth() + 1;
  const reveillon = (mesIni === 12 && diaIni >= 26) || (mesIni === 12 && mesFim === 1);
  const altaTemporada = reveillon || mesIni === 1 || mesIni === 7;
  return {
    valido: true,
    noites,
    altaTemporada,
    motivo: altaTemporada
      ? 'Alta temporada: é quando o golpe de temporada mais fatura. Preço baixo + pressa por sinal = pare.'
      : 'Fora do pico clássico de alta temporada — o checklist continua valendo inteiro.',
  };
}
