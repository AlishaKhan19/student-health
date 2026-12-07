import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://test-project.supabase.co',
      SUPABASE_ANON_KEY: 'test-anon-key-0000000000',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key-0000000000',
      FRONTEND_ORIGIN: 'http://localhost:5173',
    },
  },
});
