import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests send far more requests than a person would. rate-limit.test.ts sets its own limits.
    env: { WRITES_PER_MINUTE: '100000', ORDERS_PER_10_MINUTES: '100000' },
  },
});
