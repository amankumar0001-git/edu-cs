import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/main.tsx'],
      // Coverage gate (H6). Set just below the current measured levels
      // (~7% lines) as a regression floor — component tests barely exist yet.
      // Ratchet these UP as H8 (critical-path component tests) lands.
      thresholds: {
        lines: 5,
        statements: 5,
        functions: 20,
        branches: 40,
      },
    },
  },
});
