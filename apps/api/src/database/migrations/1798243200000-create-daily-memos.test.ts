import { DataSource } from 'typeorm';

import { createDataSourceOptions } from '@/database/data-source-options';

import { CreateProjects1792886400000 } from './1792886400000-create-projects';
import { DropProjectsArchivedAt1795219200000 } from './1795219200000-drop-projects-archived-at';
import { CreateIssues1795305600000 } from './1795305600000-create-issues';
import { CreateMilestones1795910400000 } from './1795910400000-create-milestones';
import { DropMilestonesDeletedAt1796169600000 } from './1796169600000-drop-milestones-deleted-at';
import { DropIssuesVersion1796169660000 } from './1796169660000-drop-issues-version';
import { CreateDailyMemos1798243200000 } from './1798243200000-create-daily-memos';

const AT = '2026-12-26T00:00:00.000Z';

let dataSource: DataSource;

beforeEach(async () => {
  // 메모 테이블이 생기기 전 스키마에 프로젝트가 하나 있는 상태에서 시작함
  const options = {
    ...createDataSourceOptions(':memory:'),
    migrations: [
      CreateProjects1792886400000,
      DropProjectsArchivedAt1795219200000,
      CreateIssues1795305600000,
      CreateMilestones1795910400000,
      DropMilestonesDeletedAt1796169600000,
      DropIssuesVersion1796169660000,
    ],
  };
  dataSource = await new DataSource(options).initialize();
  await dataSource.query(
    `INSERT INTO projects (name, color, created_at) VALUES ('독서 기록', 'indigo', '${AT}')`,
  );

  const queryRunner = dataSource.createQueryRunner();
  await new CreateDailyMemos1798243200000().up(queryRunner);
  await queryRunner.release();
});

afterEach(async () => {
  await dataSource.destroy();
});

describe('그날 메모 테이블 만들기', () => {
  test('쓰던 데이터를 잃지 않도록 테이블을 더해도 이미 있는 행은 그대로 둔다', async () => {
    // When
    await dataSource.query(
      `INSERT INTO daily_memos (date, text) VALUES ('2026-12-26', '책장 정리는 내일')`,
    );

    // Then
    const memos: unknown = await dataSource.query(`SELECT * FROM daily_memos`);
    const projects: unknown[] = await dataSource.query(`SELECT * FROM projects`);
    expect(memos).toEqual([{ date: '2026-12-26', text: '책장 정리는 내일' }]);
    expect(projects).toHaveLength(1);
  });

  test('날짜마다 메모가 하나이도록 같은 날짜를 두 번 넣으면 거부한다', async () => {
    // Given
    await dataSource.query(`INSERT INTO daily_memos (date, text) VALUES ('2026-12-26', '첫 글')`);

    // When
    const attempt = dataSource.query(
      `INSERT INTO daily_memos (date, text) VALUES ('2026-12-26', '둘째 글')`,
    );

    // Then
    await expect(attempt).rejects.toThrow(/UNIQUE constraint failed/);
  });

  test('글이 없는 행이 생기지 않도록 text가 없으면 거부한다', async () => {
    // When
    const attempt = dataSource.query(`INSERT INTO daily_memos (date) VALUES ('2026-12-26')`);

    // Then
    await expect(attempt).rejects.toThrow(/NOT NULL constraint failed/);
  });

  test('직접 되돌릴 수 있도록 down은 테이블을 지운다', async () => {
    // When
    const queryRunner = dataSource.createQueryRunner();
    await new CreateDailyMemos1798243200000().down(queryRunner);
    await queryRunner.release();

    // Then
    const tables: unknown[] = await dataSource.query(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'daily_memos'`,
    );
    expect(tables).toEqual([]);
  });
});
