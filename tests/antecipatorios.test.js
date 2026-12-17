// Testes antecipatórios (A109): metamórfico + combinatorial (pairwise de status).
import { describe, expect, it } from "vitest";
import { calcularVeredito, ITENS, STATUS } from "../src/lib/checklist.js";

const base = () => Object.fromEntries(ITENS.map((i) => [i.id, "ok"]));
describe("antecipatórios", () => {
  it("metamórfico: piorar uma resposta nunca melhora o veredito", () => {
    const ordem = { "baixo-risco": 0, atencao: 1, "alto-risco": 2 };
    const antes = calcularVeredito(base());
    for (const item of ITENS.slice(0, 12)) {
      const respostas = base(); respostas[item.id] = "alerta";
      const depois = calcularVeredito(respostas);
      expect(ordem[depois.nivel] ?? 0).toBeGreaterThanOrEqual(ordem[antes.nivel] ?? 0);
    }
  });
  it("combinatorial pairwise: status×status em dois itens sempre produz veredito válido", () => {
    for (const s1 of STATUS) for (const s2 of STATUS) {
      const respostas = base();
      respostas[ITENS[0].id] = s1; respostas[ITENS[1].id] = s2;
      const v = calcularVeredito(respostas);
      expect(v).toBeTruthy();
      expect(typeof v.nivel).toBe("string");
    }
  });
});
