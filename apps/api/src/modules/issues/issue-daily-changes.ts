import { CLOSED_ISSUE_STATUS, INITIAL_ISSUE_STATUS } from '@lokibench/shared/domain';

import { dayjs } from '@/utils/dayjs';

import type { DailyIssueChanges, DayRange, Issue, StatusEvent } from './issue.model';

// 하루 변화 계산에 쓰는 이슈 칸
export type DailyIssue = Pick<Issue, 'id' | 'createdAt'>;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 날짜 하루를 서버 로컬 시간대의 시각 범위로 바꾼다.
 *
 * @param date YYYY-MM-DD
 * @returns 그날 0시(포함)와 다음 날 0시(제외)
 */
export function toDayRange(date: string): DayRange {
  const start = dayjs(date).startOf('day');
  return { start: start.toDate(), end: start.add(1, 'day').toDate() };
}

interface SummarizeDailyIssueChangesParams {
  issues: DailyIssue[];
  statusEvents: StatusEvent[];
  range: DayRange;
}

/**
 * 하루 동안 이슈에 일어난 일을 닫음, 진행, 새로 생김으로 나눈다.
 *
 * - 그날 상태를 바꾼 이슈는 그날 끝 상태 하나로만 나눈다. 닫혔으면 닫음, 열려 있고 To do가 아니면 진행, To do면 어디에도 넣지 않는다
 * - 이슈의 지금 상태를 보지 않고 그날의 기록만 쓴다. 그래서 지난 날의 결과는 나중에 이슈를 고쳐도 달라지지 않는다
 * - 처리일은 만든 시각부터 그날 마지막으로 닫은 시각까지를 일 단위로 반올림한다 (최소 1일)
 * - 닫음과 진행은 그날 마지막으로 움직인 시각이 이른 것부터, 새로 생김은 만든 시각이 이른 것부터 준다
 *
 * @param params.issues 모든 이슈
 * @param params.statusEvents 그날 범위 안의 상태 변경 기록 (시각 오름차순)
 * @param params.range 그날의 시각 범위
 * @returns 닫음, 진행, 새로 생김 목록
 */
export function summarizeDailyIssueChanges({
  issues,
  statusEvents,
  range,
}: SummarizeDailyIssueChangesParams): DailyIssueChanges {
  const eventsByIssue = new Map<number, StatusEvent[]>();
  // 기록이 시각순이라, 이슈를 지웠다가 다시 넣으면 Map의 순서가 마지막 기록이 이른 이슈부터가 됨
  for (const event of statusEvents) {
    const events = eventsByIssue.get(event.issueId) ?? [];
    eventsByIssue.delete(event.issueId);
    eventsByIssue.set(event.issueId, [...events, event]);
  }
  const changes: DailyIssueChanges = { closed: [], progressed: [], created: [] };

  for (const [issueId, events] of eventsByIssue) {
    const issue = issues.find(({ id }) => id === issueId);
    const firstEvent = events[0];
    const lastEvent = events.at(-1);
    if (issue === undefined || lastEvent === undefined) continue;

    const statuses = [firstEvent.from, ...events.map((event) => event.to)];

    if (lastEvent.to === CLOSED_ISSUE_STATUS) {
      const elapsedMs = lastEvent.at.getTime() - issue.createdAt.getTime();
      const leadDays = Math.max(1, Math.round(elapsedMs / DAY_MS));
      changes.closed.push({ issueId, statuses, leadDays });
    } else if (lastEvent.to !== INITIAL_ISSUE_STATUS) {
      changes.progressed.push({ issueId, statuses });
    }
  }

  changes.created = issues
    .filter(({ createdAt }) => createdAt >= range.start && createdAt < range.end)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id)
    .map(({ id }) => ({
      issueId: id,
      status: eventsByIssue.get(id)?.at(-1)?.to ?? INITIAL_ISSUE_STATUS,
    }));

  return changes;
}
