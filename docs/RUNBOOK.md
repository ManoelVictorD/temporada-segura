# Runbook: temporada-segura

## Serviço
Checklist anti-golpe de aluguel de temporada: fotos, endereço, CRECI,
contrato e recebedor do Pix conferidos antes do sinal, com veredito de
risco e contrato-modelo. PWA instalável, tudo local, gratuito e offline,
publicado em https://manoelvictord.github.io/temporada-segura/ . Lógica em
`src/lib/checklist.js`, contrato em `src/lib/contract.js`, relatório em
`src/lib/report.js`; nenhum dado do imóvel ou da pessoa sai do aparelho.

## Subida
1. Na raiz de `temporada-segura`: `npm ci && npm test && npm run typecheck && npm run lint`
2. `npm run build` e `npm run preview` (127.0.0.1:4173) conferindo o
   checklist completo com os exemplos de `src/lib/exemplos.js`.
3. `npm run console-check` e `npm run perf-budget` sobre o build.
4. Publicação de `temporada-segura` pelo workflow `pages.yml`; release pelo `release.yml`.
   Mudança em critério de risco exige teste com anúncio fictício.

## Verificação de saúde
- `uptime.yml` verde, PWA offline após primeira visita, console silencioso.
- Fumaça: anúncio fictício com recebedor Pix divergente do locador gera
  veredito de risco alto e o contrato-modelo abre preenchível.
- Limiar do SLO (`docs/SLO.md`) para checklist de aluguel de temporada: orçamento de erro mensal de 1% das
  verificações de uptime de `temporada-segura`.

## Sintomas e diagnóstico
- Veredito brando para golpe conhecido: reproduzir em
  `src/lib/checklist.js` e `src/lib/validators.js` com `npm test`; ajustar
  critério só com caso fictício que prove antes e depois.
- Contrato-modelo com cláusula quebrada ou campo trocado: inspecionar
  `src/lib/contract.js` e gerar o documento com dado fictício.
- Relatório não exporta: testar `src/lib/report.js` e `src/lib/store.js`
  via suíte; exportação não pode depender de rede.
- Offline quebrado após publicação: conferir service worker no build
  servido pelo preview, não só no fonte.

## Mitigação
- Orientação que afrouxa a conferência antes do Pix é risco direto de
  prejuízo: corrigir na mesma passada ou republicar a última versão boa
  pelo `pages.yml`, com registro no `CHANGELOG.md`.
- Nunca pedir anúncio real com dado pessoal, chave Pix real ou documento
  para diagnosticar; só exemplo fictício.

## Rollback
Seguir `docs/ROLLBACK.md` de `temporada-segura`: redeploy do commit da última tag boa no Pages,
verificar o checklist, o console e a suíte no commit restaurado, registrar causa no
`CHANGELOG.md`. O checklist salvo no aparelho não é tocado.

## Escalação e contato
Responsável por `temporada-segura`: Manoel Victor Duarte. Segurança: relato privado conforme
`SECURITY.md`, nunca issue pública com detalhe explorável. Uso: issue com
template e anúncio fictício.

## Pós-incidente
Causa, impacto, correção e trava nova na mesma passada; se um roteiro de
golpe escapou do checklist, registrar o roteiro fictício e o teste novo.
