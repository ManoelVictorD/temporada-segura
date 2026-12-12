# Teste adversário — Temporada Segura (baseline A21)

Executado antes da publicação, contra as funções puras e a interface.
Automatizado em `tests/adversarial.test.js` (roda em todo CI) e complementado
pelo fuzzing (`npm run fuzz`).

## Vetores tentados e resultado

| Vetor | Resultado |
|---|---|
| XSS via título/nota/link (`<script>`, `<img onerror>`, `javascript:`) | Bloqueado — DOM só com `textContent`; link `javascript:` não é "ok" |
| Importação de JSON adulterado (id com path traversal, campos extras, textos gigantes, status forjado) | Normalizado/recusado — whitelist, tetos, status inválido vira "pendente" |
| Veredito forjado (item inventado, sinal com pontos negativos, status "OK!!!") | Não libera — trava de crítico e soma só-positiva de sinais |
| Entradas hostis nos validadores (null, objeto, array, 100 mil caracteres, caracteres de controle, emoji) | Nenhuma exceção; resultado estruturado "inválido/sem-dados" |
| Prototype pollution (`__proto__`, `constructor.prototype` no JSON importado) | Sem efeito — normalização constrói objeto novo campo a campo |
| Armazenamento local corrompido (JSON quebrado, itens sem id) | Degrada para lista vazia, app abre normalmente |
| Contrato com dado parcial/hostil | Gera modelo com lacunas e avisos, sem quebrar |
| Clickjacking (app dentro de iframe de terceiro) | Frame-buster quebra o frame antes da renderização |

## Achados corrigidos na mesma passada (regra 23)

- `sinaisAutomaticos(null)` lançava exceção — guarda de tipo adicionada e
  coberta por teste.
- `validarContrato` com contrato parcial quebrava (`undefined.replace`) —
  achado pelo fuzzing; normalização agora preenche todos os campos.
- `parseValor('7.500')` lia 7,5 em vez de 7500 (milhar pt-BR sem vírgula) —
  corrigido com teste.
- Exemplo "duvidoso" caía em "risco alto" pela quantidade de pendentes —
  recalibrado para representar cautela com críticos pendentes, sem afrouxar
  o motor.

## Fuzzing sistemático (A46)

2000 iterações com seed fixo sobre validadores, veredito, contrato,
relatório e importação, conferindo invariantes (risco e cobertura entre 0 e
100, trava de crítico, tetos de texto). Roda no CI a cada push.

## O que NÃO foi testado aqui (registrado)

- Navegadores além do Chromium headless do CI (o código usa só APIs web
  estáveis; risco residual baixo).
- Golpe real de ponta a ponta — o app orienta a verificação manual; ele não
  consulta CRECI/banco/plataforma.
