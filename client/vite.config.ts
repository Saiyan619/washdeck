import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Reads the @/ alias from tsconfig.json.
  resolve: { tsconfigPaths: true },
  // The server only allows this origin, so fail instead of moving to another port.
  server: { port: 5173, strictPort: true },
});
