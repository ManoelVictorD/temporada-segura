# Arquitetura — Temporada Segura

## Visão geral

PWA estático, sem servidor e sem dependência de runtime. O navegador baixa o
shell (HTML/CSS/JS) do GitHub Pages e tudo o mais acontece no aparelho:
checklist, veredito, contrato, histórico. O service worker cacheia só o
shell público para o uso offline.

```
index.html ── src/main.js ──┬─ src/lib/checklist.js   (itens + motor de veredito)
                            ├─ src/lib/validators.js  (CPF/CNPJ, Pix, nome, preço, link, CRECI)
                            ├─ src/lib/report.js      (sinais automáticos + relatório)
                            ├─ src/lib/contract.js    (contrato-modelo)
                            ├─ src/lib/store.js       (localStorage normalizado, export/import)
                            └─ src/lib/exemplos.js    (3 cenários fictícios)
public/ ── sw.js, manifest.webmanifest, frame-buster.js, icons/, .well-known/security.txt
```

## Decisões (e o porquê)

- **Funções puras em `src/lib/`** — validadores e veredito não conhecem DOM
  nem rede; são testados isolados, com teste adversário e fuzzing. A
  interface é uma casca fina sobre elas.
- **Veredito fail-closed** — crítico em alerta trava em "não pague"; crítico
  pendente limita a "cautela"; sinal automático só soma risco. Um app
  anti-golpe que falha aberto é pior que nenhum app.
- **DOM só com `textContent`** — dado digitado/importado nunca vira HTML;
  XSS não tem porta, e a CSP restritiva é a segunda barreira.
- **localStorage com normalização estrita** — tudo que volta do
  armazenamento ou de arquivo importado passa pela mesma normalização
  (whitelist de campos, tetos, status válidos). Dado adulterado degrada,
  nunca quebra nem libera veredito.
- **Zero dependência de runtime** — o que vai ao ar é o código deste repo;
  Vite/Vitest/playwright-core são só build e teste. Menos supply-chain,
  menos peso, funciona offline.
- **Identidade visual própria** — cartão-postal verificado: ameixa profunda,
  coral de pôr do sol e papel lavanda, serifada nos títulos. Nada de
  paleta de marca nem de projeto irmão.

## Fluxos

### Verificar um anúncio
Cadastro (dados do anúncio) → sinais automáticos cruzam preço/recebedor/
chave/link → checklist item a item → veredito recalculado a cada marcação →
relatório para guardar/compartilhar.

### Contrato-modelo
Pré-preenchido a partir do anúncio → validação aponta faltantes e avisos
(sinal acima de 50%, recebedor diferente do locador, documento inválido) →
texto final para baixar/imprimir e assinar pelo gov.br antes do sinal.

### Histórico
Verificações salvas no aparelho (teto de 200), exportação/importação em JSON
com normalização na entrada.

## Limites (registrados)

- Não consulta CRECI, banco nem plataforma: orienta a conferência manual.
- Sem sincronização entre aparelhos (export/import manual é o caminho).
- Contrato-modelo é ponto de partida, não substitui advogado.

## Testes

`npm test` (Vitest): validadores, motor de veredito, exemplos, contrato,
armazenamento, importação hostil e teste adversário. `npm run fuzz`: 2000
iterações com seed fixo sobre as funções puras. Console silencioso (A39)
verificado em Chromium headless real, local e no CI.
