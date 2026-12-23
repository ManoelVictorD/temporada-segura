import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Gate ESP-16 (2026-12-23): cores forcadas reais no CSS carregado,
// com foco visivel e estado em cores do sistema, nunca so por fundo.
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

describe("ESP-16 cores forcadas (forced-colors)", () => {
  it("bloco forced-colors com cores do sistema e foco", () => {
    expect(css).toContain("@media (forced-colors: active)");
    const bloco = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(bloco.length).toBeGreaterThan(400);
    expect(bloco).toContain("outline: 3px solid Highlight");
    expect(bloco).toContain(":focus-visible");
    expect(bloco).toContain("CanvasText");
    expect(bloco).toContain("ButtonText");
    expect(bloco).toContain("LinkText");
    expect(bloco).toContain("GrayText");
    expect(bloco).toContain("forced-color-adjust: auto");
    expect(css).not.toContain("forced-color-adjust: none");
  });
});
