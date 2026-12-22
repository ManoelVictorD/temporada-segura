// Estados da UI (A95): carregando/vazio/erro reais e testados.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
const main = readFileSync(join(process.cwd(), "src/main.js"), "utf8");
const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");

describe("estados da UI — carregando, vazio e erro", () => {
  it("carregando: skeleton acessível no HTML, removido ao montar", () => {
    expect(html).toContain('id="estado-carregando"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Carregando");
    expect(css).toContain(".estado-carregando");
    expect(css).toContain("prefers-reduced-motion");
    expect(main).toContain("estado-carregando");
    expect(main).toContain("remove()");
  });

  it("vazio: orienta a próxima ação em vez de tela em branco", () => {
    expect(main).toContain("Nenhuma verificação ainda neste aparelho");
  });

  it("erro: falha é explicada com recuperação, sem travar a tela", () => {
    expect(main.toLowerCase()).toContain("não pague");
  });
});

// Regressao CLS AUD-04 2026-12-22 (mobile 390 CLS 0,146 FOOTER.rodape;
// 768 CLS 0,099; 1440 CLS 0,057): a tela inicial so nascia no JS e o
// skeleton pequeno no fluxo era trocado pela pagina inteira, empurrando
// o rodape apos a primeira pintura. Correcao: tela inicial
// pre-renderizada no HTML e skeleton fora do fluxo (pilula fixa).
import { EXEMPLOS } from "../src/lib/exemplos.js";

describe("cls-rodape-deslocado: inicio pre-renderizado, skeleton fora do fluxo", () => {
  it("hero, passos e exemplos ja nascem no HTML", () => {
    expect(html).toContain('<section class="hero">');
    expect(html).toContain("Ela existe?");
    expect(html).toContain("Veja o veredito funcionando");
    for (const ex of EXEMPLOS) expect(html).toContain(ex.titulo);
  });

  it("skeleton depois do conteudo e fora do fluxo no CSS", () => {
    expect(html.indexOf('class="hero"')).toBeLessThan(html.indexOf('id="estado-carregando"'));
    expect(css).toContain(".estado-carregando { position: fixed;");
  });
});
