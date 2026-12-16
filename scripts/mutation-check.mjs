// mutation-check.mjs — onda 6 (16/12/2026): mutacao dirigida real.
// Mutantes nomeados em copias temporarias; a suite alvo tem que matar
// cada um. Score = mortos/total; thresholds.break = 100 (ratchet: nenhum
// mutante vivo). Mutante vivo = teste fraco = exit 1. Repo nao e tocado.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const thresholds = { break: 100 };
const COPIAR = ["src", "tests", "package.json", "vitest.config.js", "index.html"];
const MUT_CWD = ".";
const TEST_CMD = ["./node_modules/.bin/vitest", "run", "tests/validators.test.js", "tests/elevacao.test.js"];
const MUTANTES = [
  [
    "src/lib/validators.js",
    "if (d.length !== 11 || /^(\\d)\\1{10}$/.test(d)) return false;",
    "if (d.length !== 11) return false;",
    "CPF repetido aceito"
  ],
  [
    "src/lib/validators.js",
    "if (d.length !== 14 || /^(\\d)\\1{13}$/.test(d)) return false;",
    "if (d.length !== 14) return false;",
    "CNPJ repetido aceito"
  ],
  [
    "src/lib/validators.js",
    "return valor.replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]/g, '').slice(0, max);",
    "return valor.slice(0, max);",
    "controle nao removido do texto"
  ]
];
let vivos = 0;
for (const [arquivo, original, mutado, descricao] of MUTANTES) {
  const tmp = mkdtempSync(join(tmpdir(), 'onda6-mut-'));
  try {
    for (const nome of COPIAR) {
      const origem = join(raiz, nome);
      if (existsSync(origem)) cpSync(origem, join(tmp, nome), { recursive: true });
    }
    for (const nm of ['node_modules', 'simulator/node_modules']) {
      if (existsSync(join(raiz, nm))) {
        spawnSync('mkdir', ['-p', join(tmp, dirname(nm))]);
        spawnSync('ln', ['-s', join(raiz, nm), join(tmp, nm)]);
      }
    }
    const alvo = join(tmp, arquivo);
    const fonte = readFileSync(alvo, 'utf8');
    if (!fonte.includes(original)) {
      console.error(`ERRO: trecho do mutante nao encontrado em ${arquivo}: ${original}`);
      process.exit(2);
    }
    writeFileSync(alvo, fonte.replace(original, mutado));
    const proc = spawnSync(TEST_CMD[0], TEST_CMD.slice(1),
      { cwd: join(tmp, MUT_CWD), encoding: 'utf8', timeout: 600000, env: { ...process.env, MUTATION_CHECK: '1' } });
    const morto = proc.status !== 0;
    console.log(`${morto ? 'MORTO' : 'VIVO '} — ${descricao}`);
    if (!morto) vivos += 1;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
const score = Math.round(((MUTANTES.length - vivos) / MUTANTES.length) * 100);
console.log(`mutation score ${score}% (break ${thresholds.break}%)`);
if (score < thresholds.break) { console.error(`FALHA: ${vivos} mutante(s) vivo(s).`); process.exit(1); }
console.log(`OK: ${MUTANTES.length}/${MUTANTES.length} mutantes mortos.`);
