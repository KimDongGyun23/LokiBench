import type { DataSourceOptions } from 'typeorm';

import { DailyMemoEntity } from '@/modules/daily-memos/daily-memo.entity';
import { IssueCounterEntity, IssueEntity, IssueEventEntity } from '@/modules/issues/issue.entity';
import { MilestoneEntity } from '@/modules/milestones/milestone.entity';
import { ProjectEntity } from '@/modules/projects/project.entity';

import { CreateProjects1792886400000 } from './migrations/1792886400000-create-projects';
import { DropProjectsArchivedAt1795219200000 } from './migrations/1795219200000-drop-projects-archived-at';
import { CreateIssues1795305600000 } from './migrations/1795305600000-create-issues';
import { CreateMilestones1795910400000 } from './migrations/1795910400000-create-milestones';
import { DropMilestonesDeletedAt1796169600000 } from './migrations/1796169600000-drop-milestones-deleted-at';
import { DropIssuesVersion1796169660000 } from './migrations/1796169660000-drop-issues-version';
import { CreateDailyMemos1798243200000 } from './migrations/1798243200000-create-daily-memos';

/**
 * sqlite 연결 설정을 만든다.
 *
 * - 스키마는 마이그레이션으로만 바꾸고, 기동할 때마다 남은 마이그레이션을 실행한다
 * - 빌드 결과 경로가 달라도 찾을 수 있게 마이그레이션은 glob 대신 클래스로 넘긴다
 *
 * @param databasePath DB 파일 경로. 테스트는 ':memory:'
 * @returns TypeORM 연결 설정
 */
export function createDataSourceOptions(databasePath: string): DataSourceOptions {
  return {
    type: 'better-sqlite3',
    database: databasePath,
    entities: [
      ProjectEntity,
      IssueEntity,
      IssueEventEntity,
      IssueCounterEntity,
      MilestoneEntity,
      DailyMemoEntity,
    ],
    migrations: [
      CreateProjects1792886400000,
      DropProjectsArchivedAt1795219200000,
      CreateIssues1795305600000,
      CreateMilestones1795910400000,
      DropMilestonesDeletedAt1796169600000,
      DropIssuesVersion1796169660000,
      CreateDailyMemos1798243200000,
    ],
    migrationsRun: true,
    synchronize: false,
  };
}
