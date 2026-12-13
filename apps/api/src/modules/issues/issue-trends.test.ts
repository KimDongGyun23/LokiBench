import type { IssueStatus } from '@lokibench/shared/values';

import type { StatusEvent } from './issue.model';
import { summarizeIssueTrends, type TrendIssue } from './issue-trends';

// 2026-12-09 수요일 오전 9시 (로컬). 최근 12주는 2026-09-21 월요일 0시부터
const NOW = new Date(2026, 11, 9, 9);
const DAY_MS = 24 * 60 * 60 * 1000;

// 추이에 쓰는 칸만 가진 이슈를 만듦 (정하지 않으면 열린 이슈, 마감 없음)
function trendIssue(
  fields: Partial<TrendIssue> & Pick<TrendIssue, 'id' | 'createdAt'>,
): TrendIssue {
  return { closedAt: null, due: null, ...fields };
}

// 상태 변경 기록 한 줄을 만듦
function statusEvent(issueId: number, at: Date, from: IssueStatus, to: IssueStatus): StatusEvent {
  return { id: at.getTime(), issueId, at, kind: 'STATUS', from, to };
}

// 주 시작일로 그 주의 생성, 닫음 수를 찾음
function weekOf(trends: ReturnType<typeof summarizeIssueTrends>, weekStart: string) {
  return trends.weeks.find((week) => week.weekStart === weekStart);
}

describe('최근 12주 범위', () => {
  test('이번 주를 포함해 12주를 보이도록 11주 전 월요일부터 이번 주 월요일까지 12개 주를 준다', () => {
    // When
    const trends = summarizeIssueTrends({ issues: [], statusEvents: [], now: NOW });

    // Then
    expect(trends.weeks).toHaveLength(12);
    expect(trends.weeks[0]?.weekStart).toBe('2026-09-21');
    expect(trends.weeks[11]?.weekStart).toBe('2026-12-07');
  });

  test('주를 로컬 날짜로 나누도록 일요일 밤에 닫은 이슈는 그 주에 잡힌다', () => {
    // Given: UTC로는 같은 일요일 14:30
    const issues = [
      trendIssue({
        id: 1,
        createdAt: new Date(2026, 11, 1),
        closedAt: new Date(2026, 11, 6, 23, 30),
      }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(weekOf(trends, '2026-11-30')?.closedCount).toBe(1);
    expect(weekOf(trends, '2026-12-07')?.closedCount).toBe(0);
  });

  test('주를 로컬 날짜로 나누도록 월요일 새벽에 닫은 이슈는 그 주에 잡힌다', () => {
    // Given: UTC로는 전날인 일요일 15:30
    const issues = [
      trendIssue({
        id: 1,
        createdAt: new Date(2026, 11, 1),
        closedAt: new Date(2026, 11, 7, 0, 30),
      }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(weekOf(trends, '2026-11-30')?.closedCount).toBe(0);
    expect(weekOf(trends, '2026-12-07')?.closedCount).toBe(1);
  });

  test('12주 밖의 일이 섞이지 않도록 범위 전 일요일에 닫은 이슈는 어느 수에도 들지 않는다', () => {
    // Given
    const issues = [
      trendIssue({
        id: 1,
        createdAt: new Date(2026, 8, 10),
        closedAt: new Date(2026, 8, 20, 12),
        due: '2026-09-30',
      }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.weeks.every((week) => week.closedCount === 0)).toBe(true);
    expect(trends.averageLeadDays).toBeNull();
    expect(trends.dueComplianceRate).toBeNull();
  });
});

describe('주간 생성 vs 닫음', () => {
  test('일이 들어온 양을 보이도록 생성은 지금 상태와 상관없이 만든 주에 센다', () => {
    // Given
    const issues = [
      trendIssue({ id: 1, createdAt: new Date(2026, 10, 24, 10) }),
      trendIssue({ id: 2, createdAt: new Date(2026, 10, 25, 10), closedAt: new Date(2026, 11, 8) }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(weekOf(trends, '2026-11-23')?.createdCount).toBe(2);
    expect(weekOf(trends, '2026-12-07')?.closedCount).toBe(1);
  });

  test('닫은 날을 마지막 닫은 날로만 보도록 다시 열려 지금 열린 이슈는 닫음과 처리일에 들지 않는다', () => {
    // Given: 닫았다가 다시 열어 지금은 진행 중
    const issues = [trendIssue({ id: 1, createdAt: new Date(2026, 11, 1) })];
    const statusEvents = [
      statusEvent(1, new Date(2026, 11, 2), 'TODO', 'DONE'),
      statusEvent(1, new Date(2026, 11, 3), 'DONE', 'IN_PROGRESS'),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents, now: NOW });

    // Then
    expect(trends.weeks.every((week) => week.closedCount === 0)).toBe(true);
    expect(trends.averageLeadDays).toBeNull();
  });
});

describe('평균 처리일', () => {
  test('짧은 일도 하루로 보이도록 2시간 만에 닫은 이슈의 처리일은 1일이다', () => {
    // Given
    const createdAt = new Date(2026, 11, 8, 9);
    const issues = [trendIssue({ id: 1, createdAt, closedAt: new Date(2026, 11, 8, 11) })];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.averageLeadDays).toBe(1);
  });

  test('처리일을 하루 단위로 세도록 이슈마다 반올림한 뒤 평균한다', () => {
    // Given: 1.4일은 1일, 2.6일은 3일
    const createdAt = new Date(2026, 11, 1, 9);
    const issues = [
      trendIssue({ id: 1, createdAt, closedAt: new Date(createdAt.getTime() + 1.4 * DAY_MS) }),
      trendIssue({ id: 2, createdAt, closedAt: new Date(createdAt.getTime() + 2.6 * DAY_MS) }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.averageLeadDays).toBe(2);
  });
});

describe('마감 준수율', () => {
  test('마감일 하루 안에 닫으면 지킨 것으로 보도록 닫은 로컬 날짜를 마감과 비교한다', () => {
    // Given: 마감일 밤 11시에 닫음, 다음 날 0시 30분에 닫음, 마감 없음
    const createdAt = new Date(2026, 11, 1);
    const issues = [
      trendIssue({ id: 1, createdAt, due: '2026-12-08', closedAt: new Date(2026, 11, 8, 23) }),
      trendIssue({ id: 2, createdAt, due: '2026-12-08', closedAt: new Date(2026, 11, 9, 0, 30) }),
      trendIssue({ id: 3, createdAt, closedAt: new Date(2026, 11, 8) }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.dueComplianceRate).toBe(0.5);
  });

  test('기준이 없을 때 0%로 오해하지 않도록 마감 있는 닫힌 이슈가 없으면 null이다', () => {
    // Given
    const issues = [
      trendIssue({ id: 1, createdAt: new Date(2026, 11, 1), closedAt: new Date(2026, 11, 2) }),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.dueComplianceRate).toBeNull();
  });
});

describe('구간별 평균 체류일', () => {
  test('상태마다 머문 시간을 보이도록 생성부터 첫 상태 변경까지를 첫 구간으로 센다', () => {
    // Given
    const createdAt = new Date(2026, 11, 1, 9);
    const issues = [trendIssue({ id: 1, createdAt, closedAt: new Date(2026, 11, 4, 9) })];
    const statusEvents = [
      statusEvent(1, new Date(2026, 11, 3, 9), 'TODO', 'IN_PROGRESS'),
      statusEvent(1, new Date(2026, 11, 4, 9), 'IN_PROGRESS', 'DONE'),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents, now: NOW });

    // Then
    expect(trends.averageDwellDays).toEqual({ TODO: 2, IN_PROGRESS: 1, IN_REVIEW: 0 });
  });

  test('다시 들어온 상태도 따로 보도록 같은 상태에 두 번 들어가면 두 구간의 평균이다', () => {
    // Given: TODO 1일, 진행 1일, 다시 TODO 3일, 진행 중
    const issues = [trendIssue({ id: 1, createdAt: new Date(2026, 11, 1, 9) })];
    const statusEvents = [
      statusEvent(1, new Date(2026, 11, 2, 9), 'TODO', 'IN_PROGRESS'),
      statusEvent(1, new Date(2026, 11, 3, 9), 'IN_PROGRESS', 'TODO'),
      statusEvent(1, new Date(2026, 11, 6, 9), 'TODO', 'IN_PROGRESS'),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents, now: NOW });

    // Then
    expect(trends.averageDwellDays.TODO).toBe(2);
    expect(trends.averageDwellDays.IN_PROGRESS).toBe(1);
  });

  test('끝나지 않은 시간을 섞지 않도록 지금 머무는 구간은 세지 않는다', () => {
    // Given: 생성 뒤 계속 TODO
    const issues = [trendIssue({ id: 1, createdAt: new Date(2026, 10, 1) })];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents: [], now: NOW });

    // Then
    expect(trends.averageDwellDays).toEqual({ TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0 });
  });

  test('12주 안에 끝난 구간만 보도록 범위 전에 시작해 안에서 끝난 구간은 세고 범위 전에 끝난 구간은 뺀다', () => {
    // Given: TODO가 범위 전에 끝나고, IN_REVIEW는 범위 전에 시작해 범위 안에서 끝남
    const issues = [trendIssue({ id: 1, createdAt: new Date(2026, 8, 1, 9) })];
    const statusEvents = [
      statusEvent(1, new Date(2026, 8, 3, 9), 'TODO', 'IN_REVIEW'),
      statusEvent(1, new Date(2026, 8, 23, 9), 'IN_REVIEW', 'IN_PROGRESS'),
    ];

    // When
    const trends = summarizeIssueTrends({ issues, statusEvents, now: NOW });

    // Then
    expect(trends.averageDwellDays).toEqual({ TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 20 });
  });
});
