import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`.
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // Unit specs assume the reviewed-athar section is off unless a test turns it on explicitly.
    // DATABASE_URL: specs that import AppModule validate the environment, which needs a string; an empty one keeps
    // the SQL parity suite off (CI passes '' too). A URL already in the environment is kept.
    env: { ATHAR_PUBLIC_ENABLED: 'false', DATABASE_URL: process.env['DATABASE_URL'] ?? '' },
  },
});
