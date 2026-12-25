import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/test/test-data';

import { readReviewPeriod } from './review-period';
import { formatAverageLeadDays, summarizePeriod } from './summarize-period';

const TODAY = new Date(2026, 9, 25, 9);
const WEEK = readReviewPeriod({ unit: 'week', value: '2026-10-19', today: TODAY });
const MONTH = readReviewPeriod({ unit: 'month', value: '2026-10-01', today: TODAY });

// 주어진 시각에 닫은 이슈 (만든 시각을 따로 주지 않으면 닫기 이틀 전)
function closedIssue(id: number, closedAt: Date, createdAt?: Date) {
  return buildIssueModel({
    id,
    title: `서평 ${id}`,
    status: 'DONE',
    createdAt: (createdAt ?? new Date(closedAt.getTime() - 2 * 24 * 60 * 60 * 1000)).toISOString(),
    closedAt: closedAt.toISOString(),
  });
}

function summarize(
  period: typeof WEEK,
  issues: ReturnType<typeof buildIssueModel>[],
  milestones: ReturnType<typeof buildMilestoneModel>[] = [],
) {
  return summarizePeriod({ period, issues, milestones, projects: PROJECT_MODELS });
}

describe('기간 경계', () => {
  test('주를 로컬 날짜로 나누도록 일요일 23:30에 닫은 이슈는 그 주에, 월요일 0:00 정각은 다음 주에 잡힌다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 25, 23, 30)),
      closedIssue(2, new Date(2026, 9, 26, 0, 0)),
      closedIssue(3, new Date(2026, 9, 19, 0, 0)),
      closedIssue(4, new Date(2026, 9, 18, 23, 30)),
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.closedRows.map(({ issue }) => issue.id)).toEqual([1, 3]);
  });

  test('달을 로컬 날짜로 나누도록 말일 23:30에 닫은 이슈는 그 달에, 1일 0:00 정각은 다음 달에 잡힌다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 31, 23, 30)),
      closedIssue(2, new Date(2026, 10, 1, 0, 0)),
      closedIssue(3, new Date(2026, 9, 1, 0, 0)),
      closedIssue(4, new Date(2026, 8, 30, 23, 30)),
    ];

    // When
    const summary = summarize(MONTH, issues);

    // Then
    expect(summary.closedRows.map(({ issue }) => issue.id)).toEqual([1, 3]);
  });
});

describe('닫음과 새로 생김', () => {
  test('카드와 목록이 어긋나지 않도록 닫음 수는 닫은 이슈 목록의 길이와 같다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 20, 10)),
      closedIssue(2, new Date(2026, 9, 21, 10)),
      { ...closedIssue(3, new Date(2026, 9, 22, 10)), projectId: 99 },
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.closedCount).toBe(2);
    expect(summary.closedRows).toHaveLength(2);
  });

  test('다시 연 이슈를 끝낸 일로 세지 않도록 지금 열려 있는 이슈는 닫음에 없고 새로 생김에는 있다', () => {
    // Given
    const reopened = buildIssueModel({
      id: 1,
      title: '완독 배지',
      status: 'TODO',
      createdAt: new Date(2026, 9, 20, 9).toISOString(),
      closedAt: new Date(2026, 9, 21, 9).toISOString(),
    });

    // When
    const summary = summarize(WEEK, [reopened]);

    // Then
    expect(summary.closedCount).toBe(0);
    expect(summary.createdCount).toBe(1);
  });

  test('들어온 일의 양을 보이도록 새로 생김은 지금 상태와 상관없이 그 기간에 만든 이슈를 센다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 22, 9), new Date(2026, 9, 19, 0, 0)),
      buildIssueModel({
        id: 2,
        title: '서평 2',
        createdAt: new Date(2026, 9, 25, 23, 30).toISOString(),
      }),
      buildIssueModel({
        id: 3,
        title: '서평 3',
        createdAt: new Date(2026, 9, 26, 0, 0).toISOString(),
      }),
      buildIssueModel({
        id: 4,
        title: '서평 4',
        createdAt: new Date(2026, 9, 18, 23, 30).toISOString(),
      }),
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.createdCount).toBe(2);
  });

  test('대시보드의 주간 막대와 같은 수가 나오도록 프로젝트를 찾지 못한 이슈도 새로 생김에는 센다', () => {
    // Given
    const issues = [
      { ...closedIssue(1, new Date(2026, 9, 22, 10)), projectId: 99 },
      buildIssueModel({
        id: 2,
        title: '서평 2',
        projectId: 99,
        createdAt: new Date(2026, 9, 21, 9).toISOString(),
      }),
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.createdCount).toBe(2);
    expect(summary.closedCount).toBe(0);
    expect(summary.closedRows).toEqual([]);
  });

  test('최근에 끝낸 일부터 읽도록 닫은 이슈는 닫은 시각이 늦은 것부터 놓는다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 20, 10)),
      closedIssue(2, new Date(2026, 9, 24, 10)),
      closedIssue(3, new Date(2026, 9, 22, 10)),
      closedIssue(4, new Date(2026, 9, 22, 10)),
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.closedRows.map(({ issue }) => issue.id)).toEqual([2, 4, 3, 1]);
  });

  test('행에 마일스톤과 처리일을 적도록 닫은 이슈에 프로젝트, 마일스톤, 처리일을 붙인다', () => {
    // Given
    const milestone = buildMilestoneModel({ id: 7, title: '책 상세 개편' });
    const issue = {
      ...closedIssue(1, new Date(2026, 9, 23, 9), new Date(2026, 9, 19, 9)),
      milestoneId: 7,
    };

    // When
    const [row] = summarize(WEEK, [issue], [milestone]).closedRows;

    // Then
    expect(row.project).toBe(PROJECT_MODELS[0]);
    expect(row.milestone).toBe(milestone);
    expect(row.leadDays).toBe(4);
    expect(row.closedAt).toEqual(new Date(2026, 9, 23, 9));
  });
});

describe('평균 처리일', () => {
  test('대시보드와 같은 숫자가 나오도록 이슈마다 일 단위로 반올림한 처리일을 평균한다', () => {
    // Given
    const issues = [
      closedIssue(1, new Date(2026, 9, 20, 11), new Date(2026, 9, 20, 9)),
      closedIssue(2, new Date(2026, 9, 23, 9), new Date(2026, 9, 20, 9)),
    ];

    // When
    const summary = summarize(WEEK, issues);

    // Then
    expect(summary.averageLeadDays).toBe(2);
    expect(formatAverageLeadDays(summary.averageLeadDays)).toBe('2.0d');
  });

  test('닫은 이슈가 없을 때 0일로 오해하지 않도록 평균 처리일은 null이고 줄표로 적는다', () => {
    // When
    const summary = summarize(WEEK, []);

    // Then
    expect(summary.averageLeadDays).toBeNull();
    expect(formatAverageLeadDays(summary.averageLeadDays)).toBe('-');
  });
});

describe('닫은 마일스톤', () => {
  test('끝낸 묶음을 알 수 있도록 그 기간에 닫은 마일스톤의 제목을 닫은 순서로 준다', () => {
    // Given
    const milestones = [
      buildMilestoneModel({
        id: 1,
        title: '서평 쓰기',
        closedAt: new Date(2026, 9, 24, 9).toISOString(),
      }),
      buildMilestoneModel({
        id: 2,
        title: '책 상세 개편',
        closedAt: new Date(2026, 9, 19, 0, 0).toISOString(),
      }),
      buildMilestoneModel({
        id: 3,
        title: '완독 통계',
        closedAt: new Date(2026, 9, 26, 0, 0).toISOString(),
      }),
      buildMilestoneModel({ id: 4, title: '독서 목표' }),
    ];

    // When
    const summary = summarize(WEEK, [], milestones);

    // Then
    expect(summary.closedMilestoneTitles).toEqual(['책 상세 개편', '서평 쓰기']);
  });
});
