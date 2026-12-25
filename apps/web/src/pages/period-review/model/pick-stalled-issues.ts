import { STALLED_ISSUE_DAYS } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import type { Project } from '@/entities/project/model/types';

const DAY_MS = 24 * 60 * 60 * 1000;

// 멈춘 이슈 목록의 한 줄 (dwellDays는 지금 상태에 머문 날수)
export interface StalledIssueRow {
  issue: Issue;
  project: Project;
  dwellDays: number;
}

interface PickStalledIssuesParams {
  issues: Issue[];
  projects: Project[];
  now: Date;
}

/**
 * 진행, 검토 상태에서 오래 멈춘 이슈를 고른다.
 *
 * - 체류일은 지금 상태로 옮긴 시각부터 지금까지를 일 단위로 버린 값이다
 * - 체류일이 많은 순, 같으면 번호순으로 놓는다
 * - 프로젝트를 찾지 못한 이슈는 뺀다
 *
 * @param params.issues 모든 이슈
 * @param params.projects 모든 프로젝트
 * @param params.now 지금 시각
 * @returns 멈춘 이슈의 행
 */
export function pickStalledIssues({
  issues,
  projects,
  now,
}: PickStalledIssuesParams): StalledIssueRow[] {
  return issues
    .flatMap((issue) => {
      const project = projects.find(({ id }) => id === issue.projectId);
      const dwellDays = Math.floor((now.getTime() - issue.statusChangedAt.getTime()) / DAY_MS);
      const isActive = issue.status === 'IN_PROGRESS' || issue.status === 'IN_REVIEW';
      const isStalled = isActive && dwellDays >= STALLED_ISSUE_DAYS;

      return project !== undefined && isStalled ? [{ issue, project, dwellDays }] : [];
    })
    .sort((a, b) => b.dwellDays - a.dwellDays || a.issue.number - b.issue.number);
}
