import { defineConfig, devices } from '@playwright/test';

// web은 vite.config.ts의 preview, api는 e2e-server.ts에 적힌 포트와 같아야 함
const WEB_URL = 'http://127.0.0.1:4173';
const API_HEALTH_URL = 'http://127.0.0.1:3101/api/health';

// 오늘과 이번 달을 로컬 날짜로 세므로 브라우저와 api의 시간대를 맞춤
const TIME_ZONE = 'Asia/Seoul';

export default defineConfig({
  testDir: './tests',
  // 모든 테스트가 서버 하나의 DB를 함께 쓰므로 차례로 돌림
  workers: 1,
  // 하나만 돌리려고 넣은 test.only가 올라와 나머지를 건너뛰지 않게 함
  forbidOnly: process.env.CI !== undefined,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: WEB_URL,
    timezoneId: TIME_ZONE,
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'retain-on-failure',
  },
  // 이미 떠 있는 서버에는 붙지 않음 (다른 DB를 쓰는 서버일 수 있음)
  webServer: [
    {
      command: 'node dist/e2e-server.js',
      cwd: '../api',
      url: API_HEALTH_URL,
      env: { TZ: TIME_ZONE },
      reuseExistingServer: false,
    },
    {
      command: 'pnpm exec vite preview',
      cwd: '../web',
      url: WEB_URL,
      reuseExistingServer: false,
    },
  ],
});
