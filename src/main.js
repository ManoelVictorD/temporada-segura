// main.js — interface do Temporada Segura (PWA 100% local).
//
// Sem framework e sem dependência de runtime: DOM construído com
// textContent (dado do usuário nunca vira HTML — XSS não tem porta),
// rotas por hash, estado no localStorage via store.js. Nenhuma chamada
// de rede além do próprio shell do PWA.

import { GRUPOS, calcularVeredito } from './lib/checklist.js';
import { CAMPOS_CONTRATO, gerarContrato, validarContrato } from './lib/contract.js';
import { EXEMPLOS } from './lib/exemplos.js';
import { gerarRelatorio, sinaisAutomaticos } from './lib/report.js';
import {
  MAX_VERIFICACOES, carregar, salvar, novaVerificacao, normalizarVerificacao, exportarJSON, importarJSON, apagarTudo,
  MAX_IMPORTACAO_BYTES,
} from './lib/store.js';
import { formatarBRL, parseValor } from './lib/validators.js';

const app = document.getElementById('app');
let verificacoes = carregar();

function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [chave, valor] of Object.entries(attrs)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave === 'class') el.className = valor;
    else if (chave.startsWith('on') && typeof valor === 'function') el.addEventListener(chave.slice(2), valor);
    else if (chave === 'text') el.textContent = valor;
    else el.setAttribute(chave, valor === true ? '' : String(valor));
  }
  for (const filho of filhos.flat(9)) {
    if (filho === null || filho === undefined || filho === false) continue;
    el.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return el;
}

let toastTimer = null;
function toast(mensagem) {
  const el = document.getElementById('toast');
  el.textContent = mensagem;
  el.classList.add('visivel');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visivel'), 3400);
}

function persistir() {
  const resultado = salvar(verificacoes);
  if (!resultado.ok) toast(resultado.motivo);
  return resultado.ok;
}

function baixar(nome, conteudo, tipo = 'text/plain;charset=utf-8') {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function porId(id) {
  return verificacoes.find((v) => v.id === id) ?? null;
}

function vereditoDe(v) {
  return calcularVeredito(v.respostas, sinaisAutomaticos(v.anuncio));
}

// ---------- Início ----------

function telaInicio() {
  const hero = h('section', { class: 'hero' },
    h('div', {},
      h('h1', {}, 'A casa é linda. O preço é ótimo. ', h('em', { text: 'Ela existe?' })),
      h('p', { text: 'O golpe de aluguel de temporada é sempre o mesmo roteiro: anúncio copiado, preço camarada, "dono" com pressa e um sinal por Pix para alguém que não é o dono. Na chegada, a casa não existe — ou já tem outra família dentro.' }),
      h('p', { text: 'O Temporada Segura transforma a verificação em checklist com veredito de risco: fotos, endereço, CRECI, contrato e recebedor do Pix, item a item, antes de qualquer dinheiro sair da sua conta. Tudo local, gratuito e offline.' }),
      h('div', { class: 'acoes' },
        h('a', { class: 'botao', href: '#/nova', text: 'Verificar um anúncio' }),
        h('a', { class: 'botao secundario', href: '#/guia', text: 'Como o golpe funciona' }),
      ),
    ),
    h('div', { class: 'cartao-postal', 'aria-hidden': 'true' },
      h('div', { class: 'cena' },
        h('strong', { text: 'Casa de praia com piscina' }),
        h('span', { text: 'Réveillon · metade do preço · "só hoje"' }),
      ),
      h('span', { class: 'carimbo', text: 'Verifique antes do sinal' }),
    ),
  );

  const passos = h('div', { class: 'grade' },
    ...[
      ['1', 'Cadastre o anúncio', 'Preço, datas, anunciante, chave Pix e quem o banco mostra como recebedor. Os sinais automáticos já cruzam esses dados.'],
      ['2', 'Confira item a item', '21 verificações em 6 grupos, cada uma com o passo a passo de como conferir — busca reversa de foto, portaria, CRECI, videochamada ao vivo.'],
      ['3', 'Receba o veredito', 'Risco de 0 a 100 com travas: item crítico em alerta é "não pague", sem meio-termo. Item crítico sem verificar nunca libera o sinal.'],
      ['4', 'Assine antes de pagar', 'Contrato-modelo preenchido com os dados da negociação, pronto para baixar e assinar pelo gov.br — antes do sinal, nunca depois.'],
    ].map(([n, titulo, texto]) => h('article', { class: 'cartao' },
      h('div', { class: 'numero', text: n }),
      h('h3', { text: titulo }),
      h('p', { text: texto }),
    )),
  );

  const exemplos = h('section', { class: 'painel' },
    h('h2', { text: 'Veja o veredito funcionando' }),
    h('p', { text: 'Três cenários fictícios, carregados no seu aparelho, para você ver como o checklist reage antes de digitar o anúncio real.' }),
    h('div', { class: 'grade' },
      ...EXEMPLOS.map((ex) => h('article', { class: 'cartao' },
        h('h3', { text: ex.titulo }),
        h('p', { text: ex.descricao }),
        h('button', {
          class: 'botao secundario pequeno', type: 'button', text: 'Abrir exemplo',
          onclick: () => {
            const v = novaVerificacao(ex.anuncio);
            v.respostas = JSON.parse(JSON.stringify(ex.respostas));
            verificacoes = [v, ...verificacoes];
            persistir();
            location.hash = `#/verificacao/${v.id}`;
          },
        }),
      )),
    ),
  );

  app.replaceChildren(hero, passos, exemplos);
}

// ---------- Nova verificação ----------

const CAMPOS_ANUNCIO_UI = [
  ['titulo', 'Título do anúncio', 'text', 'Ex.: Casa com piscina a 300 m da praia'],
  ['link', 'Link do anúncio', 'url', 'Cole o endereço completo do anúncio'],
  ['cidade', 'Cidade / bairro', 'text', ''],
  ['precoAnunciado', 'Preço total anunciado (R$)', 'text', 'O valor que o "dono" pediu pelo período'],
  ['precoReferencia', 'Preço típico de imóveis parecidos (R$)', 'text', 'Compare 3 anúncios semelhantes nas mesmas datas'],
  ['entrada', 'Data de entrada', 'date', ''],
  ['saida', 'Data de saída', 'date', ''],
  ['anunciante', 'Nome de quem anuncia', 'text', 'Pessoa ou imobiliária com quem você negocia'],
  ['creci', 'CRECI (se for corretor/imobiliária)', 'text', 'Ex.: 123.456-F ou 12.345-J'],
  ['telefone', 'Telefone / WhatsApp do anunciante', 'tel', ''],
  ['chavePix', 'Chave Pix que ele passou', 'text', 'A chave para onde o sinal iria'],
  ['recebedor', 'Nome do recebedor que o banco mostra', 'text', 'Simule o Pix (sem confirmar) e copie o nome exibido'],
  ['canal', 'Onde você achou o anúncio', 'text', 'Plataforma, rede social, indicação...'],
];

function formularioAnuncio(anuncio, aoMudar) {
  return h('div', { class: 'campos' },
    ...CAMPOS_ANUNCIO_UI.map(([id, rotulo, tipo, dica]) => {
      const input = h('input', {
        id: `campo-${id}`, type: tipo, value: anuncio[id] ?? '', autocomplete: 'off',
        oninput: (e) => aoMudar(id, e.target.value),
      });
      return h('div', { class: 'campo' },
        h('label', { for: `campo-${id}`, text: rotulo }),
        input,
        dica ? h('div', { class: 'dica', text: dica }) : null,
      );
    }),
  );
}

function telaNova() {
  const rascunho = {};
  const painel = h('section', { class: 'painel' },
    h('h2', { text: 'Nova verificação' }),
    h('p', { text: 'Preencha o que você já sabe do anúncio. Pode deixar campo em branco e completar depois — o checklist fica salvo no seu aparelho.' }),
    formularioAnuncio(rascunho, (id, valor) => { rascunho[id] = valor; }),
    h('div', { class: 'acoes' },
      h('button', {
        class: 'botao', type: 'button', text: 'Começar o checklist',
        onclick: () => {
          const v = novaVerificacao(rascunho);
          verificacoes = [v, ...verificacoes];
          persistir();
          location.hash = `#/verificacao/${v.id}`;
        },
      }),
    ),
  );
  app.replaceChildren(h('h1', { text: 'Verificar um anúncio' }), painel);
}

// ---------- Verificação (checklist + veredito) ----------

function blocoVeredito(v) {
  const sinais = sinaisAutomaticos(v.anuncio);
  const veredito = calcularVeredito(v.respostas, sinais);
  const barra = h('div', {});
  barra.style.width = `${veredito.risco}%`;
  return h('section', { class: `veredito ${veredito.nivel}`, id: 'veredito', 'aria-live': 'polite' },
    h('p', { class: 'rotulo', text: veredito.rotulo }),
    h('div', { class: 'medidor', role: 'img', 'aria-label': `Risco ${veredito.risco} de 100` }, barra),
    h('p', { text: `Risco ${veredito.risco}/100 · ${veredito.cobertura}% do checklist verificado (${veredito.verificados} de ${veredito.aplicaveis} itens). ${veredito.explicacao}` }),
    sinais.length > 0
      ? h('ul', { class: 'sinais' },
        ...sinais.map((s) => h('li', {}, h('strong', { text: `${s.titulo}. ` }), s.detalhe)))
      : null,
  );
}

function telaVerificacao(id) {
  const v = porId(id);
  if (!v) {
    app.replaceChildren(
      h('h1', { text: 'Verificação não encontrada' }),
      h('p', { text: 'Ela pode ter sido apagada neste aparelho.' }),
      h('a', { class: 'botao', href: '#/historico', text: 'Ver histórico' }),
    );
    return;
  }

  const cabecalho = h('div', {},
    h('h1', { text: v.anuncio.titulo || 'Verificação sem título' }),
    h('p', { text: [v.anuncio.cidade, v.anuncio.anunciante].filter(Boolean).join(' · ') || 'Complete os dados do anúncio abaixo.' }),
  );

  let vereditoEl = blocoVeredito(v);
  function atualizarVeredito() {
    const novo = blocoVeredito(v);
    vereditoEl.replaceWith(novo);
    vereditoEl = novo;
  }

  const dados = h('section', { class: 'painel' },
    h('h2', { text: 'Dados do anúncio' }),
    formularioAnuncio(v.anuncio, (campo, valor) => {
      v.anuncio[campo] = valor;
      v.atualizadoEm = Date.now();
      persistir();
      atualizarVeredito();
    }),
  );

  const grupos = GRUPOS.map((grupo) => h('section', { class: 'grupo' },
    h('h3', { text: grupo.titulo }),
    h('p', { text: grupo.resumo }),
    ...grupo.itens.map((item) => {
      const resposta = v.respostas[item.id] ?? { status: 'pendente', nota: '' };
      const caixa = h('article', { class: `item ${resposta.status}` });
      const botoes = [['ok', 'Confirmado'], ['alerta', 'Sinal de alerta'], ['pendente', 'Não verifiquei'], ['na', 'Não se aplica']]
        .map(([status, rotulo]) => h('button', {
          type: 'button', 'data-status': status, text: rotulo,
          'aria-pressed': String(resposta.status === status),
          onclick: () => {
            v.respostas[item.id] = { status, nota: v.respostas[item.id]?.nota ?? '' };
            v.atualizadoEm = Date.now();
            persistir();
            caixa.className = `item ${status}`;
            for (const b of botoes) b.setAttribute('aria-pressed', String(b.dataset.status === status));
            atualizarVeredito();
          },
        }));
      const nota = h('input', {
        class: 'nota', type: 'text', value: resposta.nota ?? '',
        placeholder: 'Nota da verificação (o que você viu, onde conferiu...)',
        'aria-label': `Nota: ${item.titulo}`,
        oninput: (e) => {
          v.respostas[item.id] = { status: v.respostas[item.id]?.status ?? 'pendente', nota: e.target.value };
          v.atualizadoEm = Date.now();
          persistir();
        },
      });
      caixa.append(
        h('div', { class: 'titulo' }, item.titulo, item.critico ? h('span', { class: 'selo-critico', text: 'crítico' }) : null),
        h('p', { class: 'como', text: item.como }),
        h('div', { class: 'opcoes' }, ...botoes),
        nota,
      );
      return caixa;
    }),
  ));

  const acoes = h('div', { class: 'acoes nao-imprimir' },
    h('a', { class: 'botao', href: `#/contrato/${v.id}`, text: 'Gerar contrato-modelo' }),
    h('button', {
      class: 'botao secundario', type: 'button', text: 'Baixar relatório',
      onclick: () => baixar('relatorio-temporada-segura.txt', gerarRelatorio(v)),
    }),
    h('button', {
      class: 'botao secundario', type: 'button', text: 'Copiar resumo',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(gerarRelatorio(v));
          toast('Resumo copiado. Cole onde quiser — família, grupo da viagem...');
        } catch {
          toast('Não consegui copiar automaticamente. Baixe o relatório.');
        }
      },
    }),
    h('button', {
      class: 'botao secundario', type: 'button', text: 'Imprimir',
      onclick: () => window.print(),
    }),
  );

  app.replaceChildren(cabecalho, vereditoEl, dados, ...grupos, acoes);
}

// ---------- Contrato ----------

function telaContrato(id) {
  const v = porId(id);
  if (!v) {
    app.replaceChildren(h('h1', { text: 'Verificação não encontrada' }),
      h('a', { class: 'botao', href: '#/historico', text: 'Ver histórico' }));
    return;
  }
  // Pré-preenche a partir do anúncio quando o contrato ainda está vazio.
  const c = v.contrato;
  c.locadorNome = c.locadorNome || v.anuncio.anunciante || '';
  c.chavePix = c.chavePix || v.anuncio.chavePix || '';
  c.recebedorNome = c.recebedorNome || v.anuncio.recebedor || '';
  c.entrada = c.entrada || v.anuncio.entrada || '';
  c.saida = c.saida || v.anuncio.saida || '';
  c.valorTotal = c.valorTotal || v.anuncio.precoAnunciado || '';

  const documento = h('pre', { class: 'documento', id: 'contrato-texto' });
  const avisosEl = h('div', {});
  function atualizar() {
    documento.textContent = gerarContrato(v.contrato);
    const { faltando, avisos } = validarContrato(v.contrato);
    const blocos = [];
    if (faltando.length > 0) {
      blocos.push(h('p', { class: 'aviso', text: `Ainda faltam: ${faltando.join('; ')}. O modelo sai com lacunas até preencher.` }));
    }
    for (const aviso of avisos) blocos.push(h('p', { class: 'aviso', text: aviso }));
    avisosEl.replaceChildren(...blocos);
  }

  const campos = h('div', { class: 'campos' },
    ...CAMPOS_CONTRATO.map((campo) => {
      const tipo = campo.id === 'entrada' || campo.id === 'saida' ? 'date' : 'text';
      const input = h('input', {
        id: `contrato-${campo.id}`, type: tipo, value: v.contrato[campo.id] ?? '', autocomplete: 'off',
        oninput: (e) => {
          v.contrato[campo.id] = e.target.value;
          v.atualizadoEm = Date.now();
          persistir();
          atualizar();
        },
      });
      return h('div', { class: 'campo' },
        h('label', { for: `contrato-${campo.id}`, text: campo.rotulo + (campo.obrigatorio ? ' *' : '') }),
        input,
      );
    }),
  );

  const total = parseValor(v.contrato.valorTotal);
  const painel = h('section', { class: 'painel' },
    h('h2', { text: 'Dados do contrato' }),
    h('p', { text: 'Modelo em linguagem clara, com cancelamento e devolução do sinal escritos. Assine pelo gov.br (gratuito, com validade jurídica) ANTES de pagar o sinal. Não substitui advogado em locação de valor alto.' }),
    total !== null ? h('p', { text: `Valor total informado: ${formatarBRL(total)}.` }) : null,
    campos,
    avisosEl,
    h('div', { class: 'acoes nao-imprimir' },
      h('button', {
        class: 'botao', type: 'button', text: 'Baixar contrato (.txt)',
        onclick: () => baixar('contrato-temporada.txt', gerarContrato(v.contrato)),
      }),
      h('button', { class: 'botao secundario', type: 'button', text: 'Imprimir', onclick: () => window.print() }),
      h('a', { class: 'botao secundario', href: `#/verificacao/${v.id}`, text: 'Voltar ao checklist' }),
    ),
  );
  atualizar();
  app.replaceChildren(h('h1', { text: 'Contrato-modelo de locação por temporada' }), painel, documento);
}

// ---------- Histórico ----------

function telaHistorico() {
  const lista = verificacoes.length === 0
    ? h('p', { text: 'Nenhuma verificação ainda neste aparelho.' })
    : h('div', { class: 'lista-historico' },
      ...verificacoes.map((v) => {
        const veredito = vereditoDe(v);
        const data = new Date(v.atualizadoEm).toLocaleDateString('pt-BR');
        return h('article', { class: 'cartao registro' },
          h('div', { class: 'info' },
            h('strong', { text: v.anuncio.titulo || 'Verificação sem título' }),
            h('div', { text: [v.anuncio.cidade, `atualizada em ${data}`, `risco ${veredito.risco}/100`].filter(Boolean).join(' · ') }),
          ),
          h('span', { class: `etiqueta ${veredito.nivel}`, text: veredito.rotulo }),
          h('a', { class: 'botao secundario pequeno', href: `#/verificacao/${v.id}`, text: 'Abrir' }),
          h('button', {
            class: 'botao perigo pequeno', type: 'button', text: 'Apagar',
            onclick: () => {
              verificacoes = verificacoes.filter((x) => x.id !== v.id);
              persistir();
              telaHistorico();
              toast('Verificação apagada deste aparelho.');
            },
          }),
        );
      }),
    );

  const arquivo = h('input', { type: 'file', accept: 'application/json,.json', class: 'nao-imprimir', 'aria-label': 'Importar verificações' });
  arquivo.addEventListener('change', async () => {
    const file = arquivo.files?.[0];
    if (!file) return;
    // Teto ANTES de ler: arquivo gigante nunca entra na memória da aba.
    if (file.size > MAX_IMPORTACAO_BYTES) {
      toast('Arquivo grande demais ou inválido.');
      return;
    }
    const resultado = importarJSON(await file.text());
    if (!resultado.ok) {
      toast(resultado.motivo);
      return;
    }
    const existentes = new Set(verificacoes.map((v) => v.id));
    const novas = resultado.verificacoes.filter((v) => !existentes.has(v.id));
    const total = verificacoes.length + novas.length;
    if (total > MAX_VERIFICACOES) {
      const descartadas = total - MAX_VERIFICACOES;
      const confirma = window.confirm(
        `Importar agora passa do limite de ${MAX_VERIFICACOES} verificações e descartaria ${descartadas} verificação(ões) mais antiga(s). Continuar mesmo assim?`,
      );
      if (!confirma) {
        toast('Importação cancelada: nada foi descartado.');
        return;
      }
    }
    verificacoes = [...novas, ...verificacoes].slice(0, MAX_VERIFICACOES);
    const gravou = persistir();
    telaHistorico();
    if (gravou) {
      toast(`${novas.length} verificação(ões) importada(s); ${verificacoes.length} gravada(s) neste aparelho.`);
    }
  });

  app.replaceChildren(
    h('h1', { text: 'Histórico de verificações' }),
    h('p', { text: 'Tudo fica só neste aparelho. Exporte para guardar ou levar para outro aparelho; importe quando precisar.' }),
    h('div', { class: 'acoes nao-imprimir' },
      h('a', { class: 'botao', href: '#/nova', text: 'Nova verificação' }),
      h('button', {
        class: 'botao secundario', type: 'button', text: 'Exportar (JSON)',
        onclick: () => baixar('temporada-segura-verificacoes.json', exportarJSON(verificacoes), 'application/json'),
      }),
      h('button', {
        class: 'botao perigo', type: 'button', text: 'Apagar tudo',
        onclick: () => {
          if (!window.confirm('Apagar TODAS as verificações deste aparelho? Telefone, chave Pix e recebedor somem junto. Não há como desfazer.')) return;
          if (!apagarTudo()) {
            toast('Não foi possível apagar: o armazenamento não confirmou a exclusão.');
            return;
          }
          verificacoes = [];
          telaHistorico();
          toast('Todas as verificações foram apagadas deste aparelho.');
        },
      }),
    ),
    h('div', { class: 'painel nao-imprimir' },
      h('h2', { text: 'Importar verificações' }),
      h('p', { text: 'Escolha um arquivo exportado pelo Temporada Segura. Arquivo de outro app é recusado.' }),
      arquivo,
    ),
    lista,
  );
}

// ---------- Guia ----------

function telaGuia() {
  const secoes = [
    ['O roteiro do golpe', 'O golpista copia fotos e descrição de um anúncio legítimo (ou de um hotel), republica por metade do preço em rede social ou site de classificados, e atende pelo WhatsApp como se fosse o dono. Ele cria urgência ("outra família fechando"), recusa videochamada e endereço exato, e pede o sinal — ou o valor total — por Pix para um nome que não é o dele. Depois do pagamento, some. A vítima só descobre na chegada, com a mala na mão, em plena alta temporada.'],
    ['Busca reversa de foto (2 minutos)', 'Salve as fotos do anúncio e pesquise no Google Lens (lens.google.com) ou no TinEye (tineye.com). Se a foto aparece em outra cidade, em site de hotel ou em anúncio com outro dono e outro preço, você achou a prova. Golpista não tem foto própria: ele só tem a foto roubada.'],
    ['A prova que só o dono faz', 'Peça uma foto nova com um papel escrito com a data de hoje e o seu nome, e uma videochamada ao vivo de dentro do imóvel mostrando a rua pela janela. Quem é dono faz em minutos. Quem roubou o anúncio inventa desculpa — e desculpa, aqui, é resposta.'],
    ['CRECI: corretor tem registro', 'Corretor de imóveis e imobiliária são obrigados por lei a ter CRECI. Peça o número e confira nome e situação no site do CRECI do estado onde fica o imóvel. Número inventado não aparece na consulta; número de outro corretor aparece com outro nome.'],
    ['O nome na tela do banco é a trava final', 'Antes de confirmar o Pix, o banco mostra o nome do recebedor. Esse nome tem que ser o do locador do contrato — não "primo", não "sócio", não empresa desconhecida. Simule o pagamento (sem confirmar) só para ler esse nome e compare no checklist. Divergiu? Não pague. Nenhuma explicação na conversa substitui esse nome.'],
    ['Sinal parcial, contrato antes', 'O padrão legítimo: contrato assinado (gov.br assina de graça, com validade jurídica), sinal de 30% a 50%, restante na entrega das chaves, recibo de tudo. Exigência de 100% antecipado fora de plataforma com garantia não é "política da casa" — é o golpe se consumando.'],
    ['Dentro da plataforma, sempre', 'Se o anúncio está numa plataforma com garantia de pagamento e o "dono" pede para fechar por fora "para economizar a taxa", ele está pedindo para você abrir mão da única proteção que tinha. É exatamente o que o golpista quer.'],
    ['Se já pagou e era golpe', 'Avise o banco imediatamente e peça a abertura do Mecanismo Especial de Devolução (MED) do Pix — quanto antes, maior a chance de bloquear o valor. Faça boletim de ocorrência (pode ser online), guarde prints do anúncio, do perfil e da conversa, e denuncie o anúncio na plataforma onde ele estava.'],
  ];
  app.replaceChildren(
    h('h1', { text: 'Guia anti-golpe de temporada' }),
    ...secoes.map(([titulo, texto]) => h('section', { class: 'painel' },
      h('h2', { text: titulo }),
      h('p', { text: texto }),
    )),
    h('div', { class: 'acoes' }, h('a', { class: 'botao', href: '#/nova', text: 'Verificar um anúncio agora' })),
  );
}

// ---------- Sobre ----------

function telaSobre() {
  app.replaceChildren(
    h('h1', { text: 'Sobre o Temporada Segura' }),
    h('section', { class: 'painel' },
      h('h2', { text: 'O que ele faz' }),
      h('p', { text: 'Checklist anti-golpe de aluguel de temporada: verificação de fotos, endereço, identidade e CRECI, contrato e recebedor do Pix, com veredito de risco e contrato-modelo. Nasceu para a cena que se repete todo Réveillon: anúncio lindo, preço camarada, sinal por Pix — e a casa não existe.' }),
      h('h2', { text: 'Privacidade' }),
      h('p', { text: 'Tudo roda no seu aparelho: sem conta, sem servidor, sem analytics, sem rastreador. As verificações ficam no armazenamento local do navegador e só saem daqui se você exportar o arquivo. Funciona offline depois da primeira visita (PWA instalável).' }),
      h('h2', { text: 'Limites honestos' }),
      h('p', { text: 'O veredito organiza a sua verificação — ele não consulta CRECI, banco nem plataforma por você, e nenhum checklist torna um golpe impossível. Item confirmado é item que você conferiu; marque com honestidade. O contrato-modelo é um ponto de partida em linguagem clara e não substitui advogado em locação de valor alto.' }),
      h('h2', { text: 'Segurança do próprio app' }),
      h('p', { text: 'Código aberto (licença MIT), zero dependência de runtime, CSP restritiva, CI com varredura de segredos, análise estática, DAST e console silencioso verificado. O modelo de ameaças está no repositório (THREAT-MODEL.md).' }),
    ),
  );
}

// ---------- Roteador ----------

function navegar() {
  const hash = location.hash || '#/';
  const [rota, parametro] = hash.replace(/^#\//, '').split('/');
  const mapa = { '': 'inicio', nova: 'nova', historico: 'historico', guia: 'guia', sobre: 'sobre', verificacao: 'historico', contrato: 'historico' };
  for (const link of document.querySelectorAll('[data-nav]')) {
    link.classList.toggle('ativo', link.dataset.nav === (mapa[rota] ?? ''));
  }
  if (rota === '' ) telaInicio();
  else if (rota === 'nova') telaNova();
  else if (rota === 'verificacao') telaVerificacao(parametro);
  else if (rota === 'contrato') telaContrato(parametro);
  else if (rota === 'historico') telaHistorico();
  else if (rota === 'guia') telaGuia();
  else if (rota === 'sobre') telaSobre();
  else telaInicio();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', navegar);

// Selo de rede: honesto sobre o estado, sem escrever no console.
function atualizarSelo() {
  const selo = document.getElementById('selo-rede');
  if (selo) selo.textContent = navigator.onLine ? 'Offline pronto' : 'Você está offline — tudo funciona';
}
window.addEventListener('online', atualizarSelo);
window.addEventListener('offline', atualizarSelo);
atualizarSelo();

// Service worker: só o shell público (baseline A29). Registro silencioso:
// falha de registro (navegador antigo, contexto inseguro) não quebra o app.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}

// Sanidade do estado carregado (dado local adulterado não derruba o app).
verificacoes = verificacoes.map(normalizarVerificacao).filter(Boolean);
navegar();
document.getElementById('estado-carregando')?.remove();
