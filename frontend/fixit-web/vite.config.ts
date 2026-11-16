import { defineConfig } from 'vite';
import plugin from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [plugin()],
    server: {
        port: 8526,
        proxy: {
            '/api': {
                target: 'http://localhost:5080',
                changeOrigin: true,
                secure: false,
            },
        },
    }
})
