import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // api는 루프백 3001에만 떠 있어서 같은 출처로 보이게 dev 서버가 넘겨줌
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
  // 빌드 결과를 띄우는 preview는 브라우저 테스트(apps/e2e)만 씀
  // proxy를 적지 않으면 위의 3001을 따라가 실사용 DB에 닿으므로 지우지 않음
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3101' },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // 로컬 날짜와 UTC 날짜가 갈리는 경우를 어느 컴퓨터에서든 같게 재현하도록 시간대를 고정함
    env: { TZ: 'Asia/Seoul' },
  },
});
