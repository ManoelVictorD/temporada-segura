# Resposta a incidente — Temporada Segura

## 1. Quem age

O mantenedor (Manoel Victor Duarte). Reportes chegam pelo reporte privado de
vulnerabilidades do GitHub ou pelo e-mail do [SECURITY.md](../SECURITY.md).

## 2. Conter (ordem)

1. **Site adulterado ou suspeito** — despublicar o GitHub Pages (ou reverter
   para o último commit íntegro conhecido) antes de investigar: um app
   anti-golpe adulterado vira isca.
2. **Segredo vazado** — revogar/rotacionar primeiro, apagar do histórico
   depois. (O app não tem segredo; o risco é credencial de CI/conta.)
3. **Dependência comprometida** — fixar na última versão boa conhecida,
   rebuildar e republicar; conferir o lockfile contra a lista de versões
   maliciosas (A36).
4. **Conta do mantenedor** — revogar sessões e tokens, trocar credenciais,
   revisar pushes recentes em todos os repos.

## 3. Prazos

- Falha crítica explorável no site: contenção imediata, correção em até 7
  dias (deploy é um push).
- Demais falhas: próximo ciclo de manutenção, registrado no changelog.

## 4. Comunicar

Sem usuários cadastrados, a comunicação é o próprio repositório: changelog,
release note e, se o site ficou adulterado, aviso no README enquanto durar.
Quem reportou recebe retorno em até 72 horas.

## 5. Registrar (post-mortem)

O que aconteceu, como entrou, o que foi contido, o que muda no processo
(baseline/checklist/CI) para não repetir — registrado no repositório.
