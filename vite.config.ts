import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The site is served from https://underthewillow.github.io/secret-santa/
export default defineConfig({
  base: '/secret-santa/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
});
