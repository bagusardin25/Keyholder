import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': join(import.meta.dirname, 'src'),
      // Outside a Next.js server build this marker package throws on purpose.
      'server-only': join(import.meta.dirname, 'node_modules/server-only/empty.js'),
    },
  },
});
