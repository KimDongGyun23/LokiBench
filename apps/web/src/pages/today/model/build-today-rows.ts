import type { DailyIssueChanges } from '@lokibench/shared/contracts';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import type { Issue } from '@/entities/issue/model/schema';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';

import { formatStatusChange } from './format-status-change';

// 오늘 화면 목록의 한 줄 (change는 행 오른쪽 끝에 적는 변화 글자)
export interface TodayRow {
  issue: Issue;
  project: Project;
  milestone: Milestone | null;
  change: string;
}

// 그날 기록으로 만드는 세 목록의 행
export interface TodayRows {
  closed: TodayRow[];
  progressed: TodayRow[];
  created: TodayRow[];
}

interface BuildTodayRowsParams {
  changes: DailyIssueChanges;
  issues: Issue[];
  projects: Project[];
  milestones: Milestone[];
}

/**
 * 하루 변화에 이슈, 프로젝트, 마일스톤을 붙여 오늘 화면의 행으로 만든다.
 *
 * - 이슈 목록이나 프로젝트 목록에서 찾지 못한 줄은 뺀다 (목록을 받은 뒤에 생긴 이슈)
 *
 * @param params.changes 서버가 준 하루 변화
 * @param params.issues 모든 이슈
 * @param params.projects 모든 프로젝트
 * @param params.milestones 모든 마일스톤
 * @returns 닫음, 진행, 새로 생김의 행 (서버가 준 순서 그대로)
 */
export function buildTodayRows({
  changes,
  issues,
  projects,
  milestones,
}: BuildTodayRowsParams): TodayRows {
  const toRows = (issueId: number, change: string): TodayRow[] => {
    const issue = issues.find(({ id }) => id === issueId);
    const project = projects.find(({ id }) => id === issue?.projectId);
    if (issue === undefined || project === undefined) return [];

    const milestone = milestones.find(({ id }) => id === issue.milestoneId) ?? null;
    return [{ issue, project, milestone, change }];
  };

  return {
    closed: changes.closed.flatMap(({ issueId, statuses, leadDays }) =>
      toRows(issueId, `${formatStatusChange(statuses)}, 총 ${leadDays}d`),
    ),
    progressed: changes.progressed.flatMap(({ issueId, statuses }) =>
      toRows(issueId, formatStatusChange(statuses)),
    ),
    created: changes.created.flatMap(({ issueId, status }) =>
      toRows(issueId, ISSUE_STATUS_LABEL[status]),
    ),
  };
}
