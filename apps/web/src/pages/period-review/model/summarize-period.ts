import { calculateLeadDays, isIssueClosed } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';

import type { ReviewPeriod } from './review-period';

// 닫은 이슈 목록의 한 줄
export interface ClosedIssueRow {
  issue: Issue;
  project: Project;
  milestone: Milestone | null;
  leadDays: number;
  closedAt: Date;
}

// 한 기간의 숫자와 닫은 이슈 목록 (closedCount는 closedRows의 길이와 같음)
export interface PeriodSummary {
  closedCount: number;
  createdCount: number;
  // 닫은 이슈가 없으면 null
  averageLeadDays: number | null;
  closedMilestoneTitles: string[];
  closedRows: ClosedIssueRow[];
}

interface SummarizePeriodParams {
  period: ReviewPeriod;
  issues: Issue[];
  milestones: Milestone[];
  projects: Project[];
}

/**
 * 한 기간에 닫은 이슈, 새로 생긴 이슈, 닫은 마일스톤을 센다.
 *
 * - 닫음은 지금 닫혀 있고 마지막으로 닫은 시각이 기간 안인 이슈다 (다시 열어 둔 이슈는 어느 기간에도 없음)
 * - 새로 생김은 지금 상태와 상관없이 기간 안에 만든 이슈다
 * - 평균 처리일은 이슈마다 일 단위로 반올림한 처리일의 평균이다
 * - 닫은 이슈는 닫은 시각이 늦은 것부터, 같으면 번호가 큰 것부터 놓는다
 * - 프로젝트를 찾지 못한 이슈는 닫음 수와 목록에서 함께 뺀다 (카드의 수와 목록의 줄 수가 어긋나지 않게 함). 새로 생김에는 센다
 *
 * @param params.period 셀 기간
 * @param params.issues 모든 이슈
 * @param params.milestones 모든 마일스톤
 * @param params.projects 모든 프로젝트
 * @returns 기간의 숫자와 닫은 이슈 목록
 */
export function summarizePeriod({
  period: { from, to },
  issues,
  milestones,
  projects,
}: SummarizePeriodParams): PeriodSummary {
  const isInPeriod = (at: Date) => from <= at && at < to;

  let createdCount = 0;
  const closedRows: ClosedIssueRow[] = [];

  for (const issue of issues) {
    if (isInPeriod(issue.createdAt)) createdCount += 1;

    const { closedAt } = issue;
    if (!isIssueClosed(issue) || closedAt === null || !isInPeriod(closedAt)) continue;
    const project = projects.find(({ id }) => id === issue.projectId);
    if (project === undefined) continue;
    closedRows.push({
      issue,
      project,
      milestone: milestones.find(({ id }) => id === issue.milestoneId) ?? null,
      leadDays: calculateLeadDays({ createdAt: issue.createdAt, closedAt }),
      closedAt,
    });
  }

  closedRows.sort(
    (a, b) => b.closedAt.getTime() - a.closedAt.getTime() || b.issue.number - a.issue.number,
  );

  const closedMilestones = milestones.flatMap(({ title, closedAt }) =>
    closedAt !== null && isInPeriod(closedAt) ? [{ title, closedAt }] : [],
  );
  closedMilestones.sort((a, b) => a.closedAt.getTime() - b.closedAt.getTime());

  return {
    closedCount: closedRows.length,
    createdCount,
    averageLeadDays:
      closedRows.length === 0
        ? null
        : closedRows.reduce((sum, { leadDays }) => sum + leadDays, 0) / closedRows.length,
    closedMilestoneTitles: closedMilestones.map(({ title }) => title),
    closedRows,
  };
}

/**
 * 평균 처리일을 카드와 보고에 적는 글자로 쓴다.
 *
 * @param averageLeadDays 평균 처리일 (닫은 이슈가 없으면 null)
 * @returns 소수 한 자리에 d를 붙인 글자, 없으면 -
 */
export function formatAverageLeadDays(averageLeadDays: number | null): string {
  return averageLeadDays === null ? '-' : `${averageLeadDays.toFixed(1)}d`;
}
