import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 60000, // 60s timeout for network operations
    hookTimeout: 60000,
    include: ['src/**/*.test.ts'],
    fileParallelism: false, // Run test files sequentially to avoid LevelDB lock conflicts
  },
});
