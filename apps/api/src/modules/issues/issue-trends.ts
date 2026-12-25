import { CLOSED_ISSUE_STATUS, type OpenIssueStatus } from '@lokibench/shared/domain';

import type { Issue, IssueTrends, StatusEvent } from './issue.model';

// 추이 계산에 쓰는 이슈 칸
export type TrendIssue = Pick<Issue, 'id' | 'createdAt' | 'closedAt' | 'due'>;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_COUNT = 12;

// 날짜를 로컬 기준 YYYY-MM-DD로 적음
function toLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// 숫자 목록의 평균 (비었으면 null)
function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * 지금이 속한 주를 포함한 12주의 월요일 0시(로컬)를 오래된 것부터 늘어놓는다.
 */
function buildWeekStarts(now: Date): Date[] {
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  thisMonday.setDate(thisMonday.getDate() - ((thisMonday.getDay() + 6) % 7));

  return Array.from({ length: WEEK_COUNT }, (_, index) => {
    const weekStart = new Date(thisMonday);
    weekStart.setDate(thisMonday.getDate() - 7 * (WEEK_COUNT - 1 - index));
    return weekStart;
  });
}

interface SummarizeIssueTrendsParams {
  issues: TrendIssue[];
  statusEvents: StatusEvent[];
  now: Date;
}

/**
 * 최근 12주(이번 주 포함, 월~일)의 이슈 추이를 계산한다.
 *
 * - 닫음은 마지막으로 닫은 시각(closedAt) 하나로만 센다. 다시 열려 지금 열린 이슈는 세지 않는다
 * - 처리일은 이슈마다 일 단위로 반올림(최소 1일)한 뒤 평균한다
 * - 체류 구간은 생성 시각에서 시작해 상태 변경 기록마다 끊고, 범위 안에서 끝난 구간만 센다 (DONE 구간과 지금 머무는 구간은 뺌)
 *
 * @param params.issues 모든 이슈
 * @param params.statusEvents 모든 상태 변경 기록 (시각 오름차순)
 * @param params.now 지금 시각
 * @returns 주별 생성, 닫음 수와 평균 처리일, 마감 준수율, 상태별 평균 체류일
 */
export function summarizeIssueTrends({
  issues,
  statusEvents,
  now,
}: SummarizeIssueTrendsParams): IssueTrends {
  const weekStarts = buildWeekStarts(now);
  const rangeStart = weekStarts[0] ?? now;
  const isInRange = (date: Date) => date >= rangeStart && date <= now;

  const weeks = weekStarts.map((weekStart) => ({
    weekStart: toLocalDate(weekStart),
    createdCount: 0,
    closedCount: 0,
  }));
  // 범위 안의 시각이 든 주 (범위 안이라 늘 있음)
  const findWeek = (date: Date) =>
    weeks[weekStarts.filter((weekStart) => weekStart <= date).length - 1];
  const leadDays: number[] = [];
  const dueResults: boolean[] = [];

  for (const issue of issues) {
    if (isInRange(issue.createdAt)) findWeek(issue.createdAt).createdCount += 1;

    if (issue.closedAt === null || !isInRange(issue.closedAt)) continue;
    findWeek(issue.closedAt).closedCount += 1;
    const elapsedMs = issue.closedAt.getTime() - issue.createdAt.getTime();
    leadDays.push(Math.max(1, Math.round(elapsedMs / DAY_MS)));
    if (issue.due !== null) dueResults.push(toLocalDate(issue.closedAt) <= issue.due);
  }

  const dwellDays: Record<OpenIssueStatus, number[]> = {
    TODO: [],
    IN_PROGRESS: [],
    IN_REVIEW: [],
  };
  const createdAtById = new Map(issues.map((issue) => [issue.id, issue.createdAt]));
  // 이슈마다 지금 구간의 상태와 시작 시각
  const openSegments = new Map<number, { status: StatusEvent['from']; startedAt: Date }>();

  for (const event of statusEvents) {
    const createdAt = createdAtById.get(event.issueId);
    if (createdAt === undefined) continue;

    const segment = openSegments.get(event.issueId) ?? { status: event.from, startedAt: createdAt };
    if (segment.status !== CLOSED_ISSUE_STATUS && isInRange(event.at)) {
      dwellDays[segment.status].push((event.at.getTime() - segment.startedAt.getTime()) / DAY_MS);
    }
    openSegments.set(event.issueId, { status: event.to, startedAt: event.at });
  }

  const doneCount = dueResults.filter(Boolean).length;
  return {
    weeks,
    averageLeadDays: average(leadDays),
    dueComplianceRate: dueResults.length === 0 ? null : doneCount / dueResults.length,
    averageDwellDays: {
      TODO: average(dwellDays.TODO) ?? 0,
      IN_PROGRESS: average(dwellDays.IN_PROGRESS) ?? 0,
      IN_REVIEW: average(dwellDays.IN_REVIEW) ?? 0,
    },
  };
}
