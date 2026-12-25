import { calculateLeadDays, compareIssueStatus, isIssueClosed } from './issue';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

describe('이슈 판단', () => {
  test('닫힘은 DONE 하나라서 DONE만 닫힌 이슈로 본다', () => {
    // When, Then
    expect(isIssueClosed({ status: 'DONE' })).toBe(true);
    expect(isIssueClosed({ status: 'TODO' })).toBe(false);
    expect(isIssueClosed({ status: 'IN_PROGRESS' })).toBe(false);
    expect(isIssueClosed({ status: 'IN_REVIEW' })).toBe(false);
  });

  test('보드의 열과 같은 순서로 놓도록 상태를 할 일, 진행, 검토, 완료 순으로 비교한다', () => {
    // When
    const sorted = (['DONE', 'TODO', 'IN_REVIEW', 'IN_PROGRESS'] as const)
      .slice()
      .sort(compareIssueStatus);

    // Then
    expect(sorted).toEqual(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
  });
});

describe('처리일', () => {
  const createdAt = new Date(2026, 9, 19, 9);
  const closedAfter = (elapsedMs: number) => new Date(createdAt.getTime() + elapsedMs);

  test('만든 날 닫은 이슈가 0일로 보이지 않도록 처리일은 최소 1일이다', () => {
    // When, Then
    expect(calculateLeadDays({ createdAt, closedAt: closedAfter(2 * HOUR_MS) })).toBe(1);
  });

  test('하루가 안 되는 차이로 숫자가 흔들리지 않도록 처리일을 일 단위로 반올림한다', () => {
    // When, Then
    expect(calculateLeadDays({ createdAt, closedAt: closedAfter(1.4 * DAY_MS) })).toBe(1);
    expect(calculateLeadDays({ createdAt, closedAt: closedAfter(2.6 * DAY_MS) })).toBe(3);
    expect(calculateLeadDays({ createdAt, closedAt: closedAfter(5 * DAY_MS) })).toBe(5);
  });
});
