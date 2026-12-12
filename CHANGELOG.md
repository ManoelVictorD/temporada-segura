# Changelog — Temporada Segura

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [1.0.0] — 2026-12-12

### Adicionado

- Checklist anti-golpe de aluguel de temporada: 21 verificações em 6 grupos
  (fotos e anúncio, endereço e imóvel, identidade e CRECI, contrato,
  pagamento e Pix, preço e pressão), cada item com o passo a passo de como
  conferir.
- Sinais automáticos cruzando os dados do anúncio: preço-isca, recebedor do
  Pix divergente do anunciante, chave Pix inválida/aleatória, link encurtado
  ou imitando marca, CRECI em formato estranho, alta temporada barata.
- Veredito de risco 0–100 com travas fail-closed: item crítico em alerta é
  "não pague"; item crítico pendente nunca libera o sinal.
- Contrato-modelo de locação por temporada preenchível, com cancelamento e
  devolução do sinal escritos, para baixar/imprimir e assinar pelo gov.br
  antes do pagamento.
- Relatório da verificação, histórico local, exportação/importação em JSON,
  três exemplos fictícios e guia anti-golpe (incluindo o que fazer se já
  pagou: MED do Pix, boletim de ocorrência, denúncia).
- PWA instalável e offline, zero dependências de runtime, identidade visual
  própria (ameixa e coral), CI completo de segurança e console silencioso
  verificado.
