import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Firebase in its own file: app updates don't force users to re-download it.
        manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'] }
      }
    }
  }
});
