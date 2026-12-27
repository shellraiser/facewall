import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: '/facewall/',

  server: {
    proxy: {
      // Forwards only users.list, with the SLACK_TOKEN injected server-side
      // (never sent to the browser). Other Slack methods stay unreachable.
      '^/api/slack/users\\.list(\\?|$)': {
        target: 'https://slack.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/slack/, '/api'),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            const token = loadEnv(mode, import.meta.dirname, 'SLACK_').SLACK_TOKEN;
            if (token) {
              proxyReq.setHeader('Authorization', `Bearer ${token}`);
            }
          });
        },
      },
    },
  },
}))
