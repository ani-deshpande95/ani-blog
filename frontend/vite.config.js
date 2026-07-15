import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// During development, proxy /api to the backend so the frontend can use
// same-origin relative URLs. In production the API base comes from VITE_API_URL.
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:4000',
                changeOrigin: true,
            },
        },
    },
});
