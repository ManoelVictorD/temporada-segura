# Temporada Segura

**Checklist anti-golpe de aluguel de temporada** — verifique fotos, endereço,
CRECI, contrato e o recebedor do Pix antes de mandar o sinal, com veredito de
risco e contrato-modelo. Tudo local, gratuito e offline (PWA instalável).

**Demo:** https://manoelvictord.github.io/temporada-segura/

## O problema

Todo Réveillon a cena se repete: anúncio lindo, preço camarada, "dono" com
pressa pedindo sinal por Pix — e na chegada a casa não existe, ou já tem outra
família dentro. O golpe copia fotos de um anúncio legítimo, republica por
metade do preço e recebe o dinheiro em nome de um terceiro. A vítima percebe
tarde demais porque ninguém transformou a verificação em um passo a passo com
veredito: as dicas existem soltas na internet, mas na hora da pressa ("outra
família fechando agora") ninguém lembra de todas.

## O que o app faz

- **Cadastro do anúncio** — preço, datas, anunciante, CRECI, telefone, chave
  Pix e o nome do recebedor que o banco mostra. Sinais automáticos cruzam
  esses dados na hora: preço-isca (muito abaixo da referência), recebedor
  divergente do anunciante, chave Pix inválida ou aleatória, link encurtado
  ou imitando marca, CRECI em formato estranho, alta temporada barata.
- **Checklist de 21 verificações em 6 grupos** — fotos e anúncio, endereço e
  imóvel, identidade e CRECI, contrato, pagamento e Pix, preço e pressão.
  Cada item traz o passo a passo de como conferir (busca reversa de foto,
  portaria do condomínio, consulta ao CRECI do estado, videochamada ao vivo).
- **Veredito de risco com travas** — risco de 0 a 100 e cobertura do
  checklist. Item crítico em alerta trava o veredito em **"Não pague"**, não
  importa o resto. Item crítico sem verificar nunca libera o sinal: na
  dúvida, o dinheiro não sai da conta.
- **Contrato-modelo** — locação por temporada em linguagem clara, preenchido
  com os dados da negociação (endereço, período, valor, sinal, recebedor,
  cancelamento e devolução), pronto para baixar, imprimir e assinar pelo
  gov.br **antes** do pagamento.
- **Relatório e histórico** — relatório da verificação para guardar ou mandar
  para a família, histórico no aparelho, exportação/importação em JSON.
- **Três exemplos fictícios** — o golpe clássico de Réveillon, uma locação
  legítima bem verificada e um caso duvidoso, para ver o veredito reagindo
  antes de digitar o anúncio real.
- **Guia anti-golpe** — o roteiro do golpe, como fazer busca reversa, a prova
  que só o dono faz, e o que fazer se já pagou (MED do Pix, boletim de
  ocorrência, denúncia).

## Como usar

1. Abra a demo (ou instale o PWA) e toque em **Nova verificação**.
2. Preencha o que sabe do anúncio — inclusive simular o Pix **sem confirmar**
   só para ler o nome do recebedor que o banco mostra.
3. Confira item a item do checklist e marque com honestidade: confirmado,
   sinal de alerta, não verifiquei ou não se aplica.
4. Só pague se o veredito liberar — e mesmo assim, só o sinal combinado,
   depois do contrato assinado, com recibo.

## Privacidade (LGPD)

Tudo roda no seu aparelho: sem conta, sem servidor, sem analytics, sem
rastreador. As verificações ficam no armazenamento local do navegador e só
saem daqui se você exportar o arquivo. Nenhum dado digitado (nome, documento,
chave Pix) é enviado para lugar nenhum. Funciona offline depois da primeira
visita.

## Aviso

O veredito organiza a sua verificação — ele não consulta CRECI, banco nem
plataforma por você, e nenhum checklist torna um golpe impossível. Item
confirmado é item que **você** conferiu. O contrato-modelo é um ponto de
partida em linguagem clara e não substitui advogado em locação de valor alto.

## Desenvolvimento

Pré-requisitos: Node.js ≥ 24.24.0 (patch de segurança vigente) e npm.

```bash
npm ci            # instala as devDependencies pelo lockfile
npm run dev       # desenvolvimento (Vite)
npm test          # testes (Vitest) — validadores, veredito, contrato, store, adversário
npm run fuzz      # fuzzing das funções puras (2000 iterações, seed fixo)
npm run lint      # node --check em todo o código
npm run build     # build de produção em dist/
npm run preview   # serve o build localmente
node scripts/console-check.mjs http://127.0.0.1:4173/  # console silencioso (A39)
```

Zero dependências de runtime: o app publicado é HTML + CSS + JavaScript puro.
Vite, Vitest, jsdom e playwright-core são só ferramentas de build e teste.

## Arquitetura

PWA estático (seção 3 da baseline de segurança): funções puras em `src/lib/`
(validadores, checklist/veredito, contrato, relatório, armazenamento),
interface em `src/main.js` com DOM construído via `textContent` (dado do
usuário nunca vira HTML), service worker cacheando só o shell público.
Detalhes em [docs/architecture.md](docs/architecture.md) e o modelo de
ameaças em [THREAT-MODEL.md](THREAT-MODEL.md).

## Segurança

CI completo a cada push: Gitleaks com trava de configuração, TruffleHog com
verificação de validade, CodeQL `security-extended`, Semgrep com SARIF, Trivy,
`npm audit` bloqueante, checagem de pacotes maliciosos conhecidos, Socket.dev,
zizmor, `actions.lock` verificado, SBOM CycloneDX, fuzzing, console
totalmente silencioso verificado em Chromium real, ZAP DAST semanal contra o
site ao vivo, OSSF Scorecard e monitoramento de uptime. Actions fixadas por
SHA, Dependabot com alerts e security updates, secret scanning com push
protection e reporte privado de vulnerabilidades habilitados.

Tripwire de detecção (canary URL, baseline A49): em implantação — a criação do token aguarda confirmação; a URL será plantada aqui assim que o token existir. Nunca acesse uma URL canary: o acesso é o alarme.

Para reportar uma vulnerabilidade, veja [SECURITY.md](SECURITY.md).

## Roadmap

- Compartilhar o relatório como imagem para grupos de família.
- Lembrete de reverificação quando a data da viagem se aproxima.
- Novos sinais automáticos conforme os golpes evoluem (a muralha é viva).

## Licença

[MIT](LICENSE) © 2026 Manoel Victor Duarte

- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/images/terms/feedback/x8eis9qnpj5lqassu9ooa9h6b/contact.php — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.
