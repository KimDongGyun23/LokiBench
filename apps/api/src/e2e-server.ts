import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp } from './configure-app';

/**
 * 브라우저 테스트(apps/e2e)가 쓸 api 서버를 띄운다.
 *
 * - 실사용 DB와 개발용 DB에 닿지 않도록 파일 없이 메모리에만 DB를 둔다 (서버를 끄면 사라짐)
 * - 평소 서버와 섞이지 않도록 포트도 다르게 쓴다
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule.forRoot({ databasePath: ':memory:' }));
  configureApp(app);
  await app.listen(3101, '127.0.0.1');
}

void bootstrap();
