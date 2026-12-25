import type { Server } from 'node:net';

import { dailyMemoSchema, errorResponseSchema } from '@lokibench/shared/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { DataSource } from 'typeorm';

import { createTestApp } from './create-test-app';

let app: INestApplication;
let dataSource: DataSource;
let server: Server;

beforeEach(async () => {
  ({ app, dataSource, server } = await createTestApp());
});

afterEach(async () => {
  await app.close();
});

// 메모를 저장하는 요청을 보냄
function putMemo(date: string, text: string) {
  return request(server).put(`/api/daily-memos/${date}`).send({ text });
}

// 메모를 읽고 계약 모양인지 확인한 메모를 돌려줌
async function readMemo(date: string) {
  const response = await request(server).get(`/api/daily-memos/${date}`);
  expect(response.status).toBe(200);
  return dailyMemoSchema.parse(response.body);
}

describe('그날 메모 읽기', () => {
  test('빈 날도 화면이 그대로 그리도록 저장한 적 없는 날짜는 빈 글을 준다', async () => {
    expect(await readMemo('2026-12-26')).toEqual({ date: '2026-12-26', text: '' });
  });

  test('없는 날짜로 묻지 못하도록 날짜가 틀리면 VALIDATION으로 준다', async () => {
    // When
    const response = await request(server).get('/api/daily-memos/abc');

    // Then
    expect(response.status).toBe(400);
    expect(errorResponseSchema.parse(response.body).code).toBe('VALIDATION');
  });
});

describe('그날 메모 저장', () => {
  test('저장한 글을 다시 열어 볼 수 있도록 저장한 글을 그 날짜로 돌려준다', async () => {
    // When
    const response = await putMemo('2026-12-26', '책장 정리는 내일\n영수증은 주말에');

    // Then
    expect(response.status).toBe(200);
    expect(dailyMemoSchema.parse(response.body)).toEqual({
      date: '2026-12-26',
      text: '책장 정리는 내일\n영수증은 주말에',
    });
    expect(await readMemo('2026-12-26')).toEqual({
      date: '2026-12-26',
      text: '책장 정리는 내일\n영수증은 주말에',
    });
  });

  test('날짜마다 메모가 하나이도록 같은 날짜에 두 번 저장하면 나중 글만 남는다', async () => {
    // Given
    await putMemo('2026-12-26', '첫 글');

    // When
    await putMemo('2026-12-26', '고친 글');

    // Then
    const rows: unknown[] = await dataSource.query(`SELECT * FROM daily_memos`);
    expect(rows).toHaveLength(1);
    expect((await readMemo('2026-12-26')).text).toBe('고친 글');
  });

  test('다른 날의 메모가 섞이지 않도록 날짜마다 따로 저장한다', async () => {
    // Given
    await putMemo('2026-12-25', '어제 글');
    await putMemo('2026-12-26', '오늘 글');

    // Then
    expect((await readMemo('2026-12-25')).text).toBe('어제 글');
    expect((await readMemo('2026-12-26')).text).toBe('오늘 글');
  });

  test('메모를 지울 수 있도록 빈 글도 저장한다', async () => {
    // Given
    await putMemo('2026-12-26', '지울 글');

    // When
    const response = await putMemo('2026-12-26', '');

    // Then
    expect(response.status).toBe(200);
    expect((await readMemo('2026-12-26')).text).toBe('');
  });

  test('2,000자를 넘는 글은 VALIDATION으로 주고 저장하지 않는다', async () => {
    // When
    const response = await putMemo('2026-12-26', '가'.repeat(2001));

    // Then
    expect(response.status).toBe(400);
    expect(errorResponseSchema.parse(response.body).code).toBe('VALIDATION');
    expect((await readMemo('2026-12-26')).text).toBe('');
  });

  test('날짜가 틀리면 VALIDATION으로 준다', async () => {
    // When
    const response = await putMemo('2026-02-30', '없는 날');

    // Then
    expect(response.status).toBe(400);
    expect(errorResponseSchema.parse(response.body).code).toBe('VALIDATION');
  });
});
