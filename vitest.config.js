import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary'],
      include: ['src/lib/**'],
      exclude: ['**/*.test.*', '**/__tests__/**'],
      // Onda 6: medido 98,2/96,4/98,2/98,5; threshold ratchet, meta >=90/85.
      thresholds: { statements: 95, branches: 93, functions: 95, lines: 95 },
    },
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
