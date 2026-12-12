import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps every asset path relative, so the same build works at
// https://<user>.github.io/<repo>/ and on localhost. The app uses hash
// routes (#/contracts) so GitHub Pages never has to know about them.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1500
  }
});
