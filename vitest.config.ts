import { defineConfig } from 'vitest/config';
import { catalogPlugin } from './src/curriculum/catalogPlugin';

export default defineConfig({
  plugins: [catalogPlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/main.tsx'],
      // Coverage gate (H6), ratcheted up as H8 component tests land (now ~13.7%
      // lines / 57% branches). Kept just below current as a regression floor;
      // raise again as coverage grows.
      thresholds: {
        lines: 10,
        statements: 10,
        functions: 25,
        branches: 50,
      },
    },
  },
});
