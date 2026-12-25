import type {
  DailyIssueChanges as DailyIssueChangesResponse,
  Issue as IssueResponse,
  IssueTrends as IssueTrendsResponse,
  OpenIssueCount as OpenIssueCountResponse,
} from '@lokibench/shared/contracts';

import type { DailyIssueChanges, Issue, IssueTrends, OpenIssueCount } from './issue.model';

/**
 * 도메인 이슈를 계약의 응답 모양으로 바꾼다.
 *
 * - JSON에는 날짜 타입이 없어서 시각을 UTC ISO 문자열로 바꾼다
 *
 * @param issue 도메인 이슈
 * @returns 응답에 그대로 실을 이슈
 */
export function toIssueResponse(issue: Issue): IssueResponse {
  return {
    id: issue.id,
    projectId: issue.projectId,
    number: issue.number,
    title: issue.title,
    due: issue.due,
    milestoneId: issue.milestoneId,
    status: issue.status,
    statusChangedAt: issue.statusChangedAt.toISOString(),
    createdAt: issue.createdAt.toISOString(),
    closedAt: issue.closedAt?.toISOString() ?? null,
  };
}

/**
 * 프로젝트 하나의 열린 이슈 수를 계약의 응답 모양으로 바꾼다.
 *
 * @param openIssueCount 도메인의 열린 이슈 수
 * @returns 응답에 그대로 실을 값
 */
export function toOpenIssueCountResponse({
  projectId,
  count,
}: OpenIssueCount): OpenIssueCountResponse {
  return { projectId, count };
}

/**
 * 최근 12주 추이를 계약의 응답 모양으로 바꾼다.
 *
 * - 칸을 하나씩 옮겨서 도메인 모양이 바뀌면 여기서 타입 오류로 드러나게 한다
 *
 * @param trends 도메인의 추이
 * @returns 응답에 그대로 실을 값
 */
export function toIssueTrendsResponse(trends: IssueTrends): IssueTrendsResponse {
  return {
    weeks: trends.weeks.map(({ weekStart, createdCount, closedCount }) => ({
      weekStart,
      createdCount,
      closedCount,
    })),
    averageLeadDays: trends.averageLeadDays,
    dueComplianceRate: trends.dueComplianceRate,
    averageDwellDays: { ...trends.averageDwellDays },
  };
}

/**
 * 도메인의 하루 변화를 계약의 응답 모양으로 바꾼다.
 *
 * @param changes 도메인의 하루 변화
 * @returns 응답에 그대로 실을 값
 */
export function toDailyIssueChangesResponse(changes: DailyIssueChanges): DailyIssueChangesResponse {
  return {
    closed: changes.closed.map(({ issueId, statuses, leadDays }) => ({
      issueId,
      statuses: [...statuses],
      leadDays,
    })),
    progressed: changes.progressed.map(({ issueId, statuses }) => ({
      issueId,
      statuses: [...statuses],
    })),
    created: changes.created.map(({ issueId, status }) => ({ issueId, status })),
  };
}
