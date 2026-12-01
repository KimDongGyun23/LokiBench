import { DataSource } from 'typeorm';

import { createDataSourceOptions } from '@/database/data-source-options';

import { CreateProjects1792886400000 } from './1792886400000-create-projects';
import { DropProjectsArchivedAt1795219200000 } from './1795219200000-drop-projects-archived-at';
import { CreateIssues1795305600000 } from './1795305600000-create-issues';
import { CreateMilestones1795910400000 } from './1795910400000-create-milestones';
import { DropMilestonesDeletedAt1796169600000 } from './1796169600000-drop-milestones-deleted-at';

const AT = '2026-11-28T00:00:00.000Z';

// SQLite가 유일 제약을 어겼을 때 내는 오류 문구
const UNIQUE_VIOLATION = /UNIQUE constraint failed/;

let dataSource: DataSource;

beforeEach(async () => {
  // 지운 표시가 있는 스키마에서 시작함
  const options = {
    ...createDataSourceOptions(':memory:'),
    migrations: [
      CreateProjects1792886400000,
      DropProjectsArchivedAt1795219200000,
      CreateIssues1795305600000,
      CreateMilestones1795910400000,
    ],
  };
  dataSource = await new DataSource(options).initialize();
  await dataSource.query(
    `INSERT INTO projects (name, color, created_at) VALUES ('독서 기록', 'indigo', '${AT}')`,
  );
});

afterEach(async () => {
  await dataSource.destroy();
});

// 마이그레이션의 up을 실행함
async function runUp(): Promise<void> {
  const queryRunner = dataSource.createQueryRunner();
  await new DropMilestonesDeletedAt1796169600000().up(queryRunner);
  await queryRunner.release();
}

describe('milestones 테이블에서 지운 표시 지우기', () => {
  test('지운 마일스톤은 되살릴 길이 없으므로 열을 지울 때 그 행도 지우고 나머지 행은 그대로 둔다', async () => {
    // Given: 지운 "별점과 서평"과 같은 제목의 살아 있는 마일스톤이 함께 있음
    await dataSource.query(
      `INSERT INTO milestones (project_id, title, created_at, deleted_at) VALUES
       (1, '별점과 서평', '${AT}', '${AT}'),
       (1, '별점과 서평', '${AT}', NULL)`,
    );

    // When
    await runUp();

    // Then: 살아 있던 행만 남고 지운 표시 열은 사라짐
    const rows: unknown = await dataSource.query(`SELECT * FROM milestones`);
    expect(rows).toEqual([
      {
        id: 2,
        project_id: 1,
        title: '별점과 서평',
        start_date: null,
        due: null,
        background: '',
        solution: '',
        expected_effect: '',
        memo: '',
        created_at: AT,
        closed_at: null,
      },
    ]);
  });

  test('프로젝트 안에서 마일스톤을 이름으로 가릴 수 있도록 열을 지운 뒤에도 같은 프로젝트에 같은 제목을 두 번 넣지 못한다', async () => {
    // Given
    await runUp();
    await dataSource.query(
      `INSERT INTO milestones (project_id, title, created_at) VALUES (1, '별점과 서평', '${AT}')`,
    );

    // When
    const attempt = dataSource.query(
      `INSERT INTO milestones (project_id, title, created_at) VALUES (1, '별점과 서평', '${AT}')`,
    );

    // Then
    await expect(attempt).rejects.toThrow(UNIQUE_VIOLATION);
  });
});
