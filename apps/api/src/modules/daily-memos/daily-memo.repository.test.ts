import { DataSource } from 'typeorm';

import { createDataSourceOptions } from '@/database/data-source-options';

import { DailyMemoEntity } from './daily-memo.entity';
import { DailyMemoRepository } from './daily-memo.repository';

let dataSource: DataSource;
let repository: DailyMemoRepository;

beforeEach(async () => {
  // HTTP와 service 없이 repository만 확인하려고 인메모리 DB 연결만 띄움
  dataSource = await new DataSource(createDataSourceOptions(':memory:')).initialize();
  repository = new DailyMemoRepository(dataSource.getRepository(DailyMemoEntity));
});

afterEach(async () => {
  await dataSource.destroy();
});

describe('그날 메모 저장', () => {
  test('날짜마다 메모가 하나이도록 같은 날짜에 다시 저장하면 행을 늘리지 않고 덮어쓴다', async () => {
    // Given
    await repository.save({ date: '2026-12-26', text: '첫 글' });

    // When
    const saved = await repository.save({ date: '2026-12-26', text: '고친 글' });

    // Then
    const rows: unknown = await dataSource.query(`SELECT * FROM daily_memos`);
    expect(saved).toEqual({ date: '2026-12-26', text: '고친 글' });
    expect(rows).toEqual([{ date: '2026-12-26', text: '고친 글' }]);
  });

  test('다른 날의 메모가 섞이지 않도록 그 날짜의 메모만 준다', async () => {
    // Given
    await repository.save({ date: '2026-12-25', text: '어제 글' });
    await repository.save({ date: '2026-12-26', text: '오늘 글' });

    // When
    const memo = await repository.findByDate('2026-12-25');

    // Then
    expect(memo).toEqual({ date: '2026-12-25', text: '어제 글' });
  });

  test('저장한 적 없는 날짜는 null을 준다', async () => {
    expect(await repository.findByDate('2026-12-26')).toBeNull();
  });
});
