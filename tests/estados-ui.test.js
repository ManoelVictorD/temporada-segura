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
