import { DataSource } from 'typeorm';

import { createDataSourceOptions } from '@/database/data-source-options';

import { CreateProjects1792886400000 } from './1792886400000-create-projects';
import { DropProjectsArchivedAt1795219200000 } from './1795219200000-drop-projects-archived-at';
import { CreateIssues1795305600000 } from './1795305600000-create-issues';
import { CreateMilestones1795910400000 } from './1795910400000-create-milestones';
import { DropMilestonesDeletedAt1796169600000 } from './1796169600000-drop-milestones-deleted-at';
import { DropIssuesVersion1796169660000 } from './1796169660000-drop-issues-version';

const AT = '2026-11-28T00:00:00.000Z';

let dataSource: DataSource | undefined;

afterEach(async () => {
  await dataSource?.destroy();
  dataSource = undefined;
});

describe('issues 테이블에서 version 열 지우기', () => {
  test('쓰던 이슈를 잃지 않도록 열을 지워도 이미 있는 행의 나머지 값은 그대로 둔다', async () => {
    // Given: version 열이 있는 스키마에 이슈가 하나 있음
    const options = {
      ...createDataSourceOptions(':memory:'),
      migrations: [
        CreateProjects1792886400000,
        DropProjectsArchivedAt1795219200000,
        CreateIssues1795305600000,
        CreateMilestones1795910400000,
        DropMilestonesDeletedAt1796169600000,
      ],
    };
    dataSource = await new DataSource(options).initialize();
    await dataSource.query(
      `INSERT INTO projects (name, color, created_at) VALUES ('독서 기록', 'indigo', '${AT}')`,
    );
    await dataSource.query(
      `INSERT INTO issues (project_id, number, title, status, status_changed_at, version, created_at)
       VALUES (1, 1, '읽은 책 별점 입력', 'TODO', '${AT}', 3, '${AT}')`,
    );

    // When
    const queryRunner = dataSource.createQueryRunner();
    await new DropIssuesVersion1796169660000().up(queryRunner);
    await queryRunner.release();

    // Then: 행은 남고 version 열만 사라짐
    const rows: unknown = await dataSource.query(`SELECT * FROM issues`);
    expect(rows).toEqual([
      {
        id: 1,
        project_id: 1,
        number: 1,
        title: '읽은 책 별점 입력',
        due: null,
        status: 'TODO',
        status_changed_at: AT,
        created_at: AT,
        closed_at: null,
        milestone_id: null,
      },
    ]);
  });
});
