import { join } from 'node:path';

import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // tsconfig의 paths와 같은 별칭
  resolve: { alias: { '@': join(__dirname, 'src') } },
  test: {
    globals: true,
    // 주 경계와 닫은 날을 로컬 날짜로 세므로, 어느 컴퓨터에서 돌려도 같은 결과가 나오게 시간대를 고정
    env: { TZ: 'Asia/Seoul' },
  },
  // esbuild는 데코레이터 메타데이터를 만들지 못해 Nest 의존성 주입이 깨지므로 swc로 변환
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
