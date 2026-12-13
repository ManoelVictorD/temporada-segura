# Modelo de ameaça — Temporada Segura

Categoria na baseline de segurança dos projetos: **seção 1 (todos) + seção 3
(site estático / PWA sem dados de usuário)**. Não há servidor, conta, banco de
dados nem pagamento dentro do app — o dinheiro que ele protege nunca passa
por aqui.

## 1. O que o app é — e o que ele não é

É um checklist local com veredito de risco e contrato-modelo. Não é
plataforma de anúncio, não consulta CRECI/banco/plataforma, não intermedia
pagamento e não garante que um imóvel existe. O veredito organiza a
verificação que a pessoa faz; item "confirmado" é item que ela conferiu.

## 2. Ativos (o que precisa ser protegido)

- **O sinal da vítima potencial** — o ativo real. A falha mais grave do app
  seria liberar ("pode avançar") um golpe: por isso o veredito tem travas
  (crítico em alerta = "não pague"; crítico pendente nunca libera).
- **Os dados digitados** — nomes, documentos, chave Pix, endereço do imóvel.
  Vivem só no armazenamento local do navegador; vazamento aqui expõe a
  pessoa a golpe direcionado.
- **A integridade do código publicado** — se o site for adulterado, ele pode
  virar a isca (ex.: trocar a orientação sobre o recebedor do Pix).
- **As credenciais de CI** — token do GitHub Actions e a cadeia de
  dependências de build.

## 3. Atores de ameaça

- **Golpista de temporada** — quer que a vítima ignore ou contorne o
  checklist; pode tentar fazer a vítima marcar itens sem conferir, ou
  importar um arquivo de verificação adulterado ("já verifiquei, importa
  aí").
- **Atacante web genérico** — XSS via dado digitado/importado, clickjacking,
  página falsa imitando o app.
- **Atacante de supply-chain** — pacote npm malicioso, Action comprometida,
  tag mutável.
- **Bisbilhoteiro** — sondagem do repositório e do site (canary A49 avisa).

## 4. Vetores e controles

### 4.1 Dado hostil digitado ou importado (XSS / corrupção do veredito)

Todo dado do usuário é renderizado com `textContent` — nunca vira HTML, em
nenhuma tela. Importação de JSON é entrada não confiável: teto de 2 MB,
JSON estrito, marca do app conferida, normalização item a item (campo
desconhecido descartado, texto com teto, status fora da lista vira
"pendente"). Respostas adulteradas não liberam veredito (teste adversário).
CSP restritiva via meta (`script-src 'self'`, sem `unsafe-inline`/`eval`)
como segunda barreira.

### 4.2 Veredito que falha aberto

O motor é função pura testada: crítico em alerta trava em "não pague",
crítico pendente limita a "cautela", nada verificado nunca libera, sinais
automáticos só somam risco (nunca subtraem). Erro de dado degrada para
"pendente/sem-dados", nunca para "ok" (OWASP A10:2025 — nunca falhar aberto).

### 4.3 Clickjacking (framing)

GitHub Pages não permite header CSP, e `frame-ancestors` na meta é ignorado
pelo navegador (e gera mensagem no console — baseline A39). A compensação
real é o frame-buster em JS (`public/frame-buster.js`), carregado no
`<head>` antes de qualquer renderização.

### 4.4 Supply-chain (dependências e Actions)

Zero dependência de runtime. DevDependencies pelo lockfile (`npm ci`),
`npm audit --audit-level=high` bloqueante, checagem de versões maliciosas
conhecidas e de dependência por URL (A36), Socket.dev no CI, Trivy,
Dependabot alerts + security updates, dependency review em PRs. Actions
fixadas por SHA com `actions.lock` (transitivas e identidades conferidas ao
vivo) verificado no CI, zizmor auditando os workflows, permissões mínimas
por job, `persist-credentials: false` nos checkouts.

### 4.5 Segredos

Gitleaks no histórico completo com trava de configuração (A51: o CI reprova
se `.gitleaks.toml` existir sem `[extend] useDefault = true`), TruffleHog com
verificação de validade (A42), secret scanning + push protection do GitHub,
pre-commit com Gitleaks (A45). Não há segredo nenhum no app: ele não chama
API nenhuma.

### 4.6 Service worker (A29)

Cacheia só o shell público e assets versionados com hash. Não há rota
autenticada nem dado de usuário no Cache Storage; as verificações vivem no
armazenamento local, fora do cache. Atualização com `updateViaCache: 'none'`
e `skipWaiting` — o PWA instalado não fica preso em build velho.

### 4.7 Privacidade e LGPD

Sem conta, sem servidor, sem analytics, sem rastreador, sem fonte externa.
Nada do que é digitado sai do aparelho, exceto o arquivo que a própria
pessoa exporta. Não há dado pessoal coletado pelo projeto (seção 3 da
baseline: B7 não se aplica; mesmo assim, o desenho é minimização total).

### 4.8 Console silencioso (A39)

Zero mensagens de console no carregamento e no fluxo principal, verificado
em Chromium headless real no CI (exemplo do golpe → veredito → item marcado
→ contrato → histórico) e localmente antes da publicação.

## 5. Mapa OWASP (A30)

| Categoria (Top 10:2025) | Como o projeto trata |
|---|---|
| A01 Broken Access Control | Sem conta nem servidor: nada para acessar indevidamente. |
| A02 Security Misconfiguration | CSP via meta, frame-buster, branch protection, permissões mínimas de CI, security.txt. |
| A03 Software Supply Chain Failures | Lockfile, audit bloqueante, A36, Socket, Actions por SHA + actions.lock, SBOM. |
| A04 Cryptographic Failures | Sem dado em trânsito próprio (HTTPS do Pages); sem criptografia caseira. |
| A05 Injection | DOM só com `textContent`; importação normalizada; sem SQL, sem shell, sem `eval`. |
| A06 Insecure Design | Veredito com travas fail-closed; contrato antes do sinal como desenho. |
| A07 Authentication Failures | Sem autenticação (nada para autenticar). |
| A08 Software or Data Integrity Failures | SRI não se aplica (nenhuma dependência externa); integridade via CI + branch protection. |
| A09 Security Logging and Alerting Failures | Uptime monitorado com issue de alerta; canary A49; alertas do GitHub. |
| A10 Mishandling of Exceptional Conditions | Dado ruim degrada para "pendente/sem-dados"; fuzzing e teste adversário cobrem o caminho. |

## 6. Baseline A1–A51 — aplicação neste projeto

Aplicados: A1–A23, A25 (SBOM como artefato de CI; sem release, não há artefato
de release para proveniência), A26 (docs/INCIDENT-RESPONSE.md), A28 (uptime
horário com issue), A29, A30, A32 (Node 24.24.0 pinado no CI e em `engines`),
A34, A36, A39, A42–A47, A49 (canary URL — ver §7), A50, A51.

Não se aplicam, com motivo (não é exceção: é escopo):

- **A7 (headers)** — GitHub Pages não permite header customizado; compensação
  obrigatória aplicada: CSP via meta + frame-buster + nenhuma dependência
  externa (logo, nenhum SRI pendente).
- **A20 (timeout/payload de servidor)** — não há servidor; o teto equivalente
  é o da importação (2 MB) e dos campos (normalização com teto).
- **A24 (container)** — não há Docker.
- **A27 (domínio)** — o site vive no domínio do GitHub Pages; nenhum domínio
  próprio envolvido.
- **A31/A37 (Supabase/RLS)** — não há Supabase nem banco.
- **A33 (descompactação)** — o app não descompacta arquivo nenhum.
- **A35 (bot/App com escrita)** — nenhuma conta de bot ou GitHub App com
  escrita neste repo; o CI usa só o `GITHUB_TOKEN` com permissões mínimas.
- **A38/A40/A41 (estação/contas do operador)** — controles do ambiente do
  mantenedor, acompanhados fora deste repo.
- **A48 (modelo de ML)** — não há modelo.
- **Seção 2 (B1–B32)** — sem back-end nem dado de usuário em servidor.

## 7. Canary (A49)

Canary do tipo URL (canarytokens.org, gratuito) plantada no README e aqui (12/12/2026): https://canarytokens.com/images/terms/feedback/x8eis9qnpj5lqassu9ooa9h6b/contact.php — se alguém acessar a URL, o alerta chega ao e-mail do mantenedor — é o alarme da muralha. Nunca canary do tipo credencial (tripularia o Gitleaks) e nunca acessar a URL plantada.

## 8. Limites honestos (o que o app NÃO promete)

- Não consulta CRECI, banco, plataforma nem busca reversa por você — ele diz
  como conferir e registra o que você conferiu.
- Marcar item sem conferir produz veredito falso; o app não tem como saber.
- O contrato-modelo não substitui advogado em locação de valor alto.
- Scorecard pode apontar itens de processo (revisão de código por terceiros,
  fuzzing externo, best-practices badge) que um projeto pessoal de um
  mantenedor só não fecha — registrados como melhoria, não como falha de
  segurança do app.

## 9. Resposta a incidente

Ver [docs/INCIDENT-RESPONSE.md](docs/INCIDENT-RESPONSE.md).

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: web.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | N/A | superfície inexistente neste repo (backend/desktop/mcp) — nunca por improbabilidade |
| 12 | XXE/zip-slip | N/A | superfície inexistente neste repo (backend/desktop) — nunca por improbabilidade |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | N/A | superfície inexistente neste repo (auth/backend/dados) — nunca por improbabilidade |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
