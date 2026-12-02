import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tells Vitest to locate standard spec files containing our code-first wrappers
    include: ['src/**/*.spec.ts', 'purchase-context/specs/**/*.spec.ts']
  }
});