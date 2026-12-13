import type { Issue } from '@lokibench/shared/contracts';

import { getIssueDueCellDate, sortIssues, type TableSort } from './table-sort';

/**
 * 테스트용 이슈를 만든다. 정하지 않은 칸은 마감 없는 할 일 상태의 같은 값을 쓴다.
 */
function buildIssue(fields: Partial<Issue> & Pick<Issue, 'id'>): Issue {
  return {
    projectId: 1,
    number: fields.id,
    title: `책 ${fields.id}권 읽기`,
    due: null,
    milestoneId: null,
    status: 'TODO',
    statusChangedAt: '2026-11-01T03:00:00.000Z',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 정렬한 이슈의 번호만 꺼낸다.
 */
function sortNumbers(issues: Issue[], sort: TableSort): number[] {
  return sortIssues(issues, sort).map(({ number }) => number);
}

describe('테이블 정렬', () => {
  const issues = [
    buildIssue({ id: 3, title: '다', status: 'IN_REVIEW', createdAt: '2026-11-03T03:00:00.000Z' }),
    buildIssue({ id: 1, title: '나', status: 'DONE', createdAt: '2026-11-02T03:00:00.000Z' }),
    buildIssue({ id: 2, title: '가', status: 'TODO', createdAt: '2026-11-04T03:00:00.000Z' }),
    buildIssue({
      id: 4,
      title: '라',
      status: 'IN_PROGRESS',
      createdAt: '2026-11-01T03:00:00.000Z',
    }),
  ];

  test.each([
    ['number', [1, 2, 3, 4]],
    ['title', [2, 1, 3, 4]],
    ['status', [2, 4, 3, 1]],
    ['createdAt', [4, 1, 3, 2]],
  ] as const)('원하는 기준으로 훑도록 %s 열로 오름차순, 내림차순 정렬한다', (column, ascending) => {
    expect(sortNumbers(issues, { column, direction: 'asc' })).toEqual(ascending);
    expect(sortNumbers(issues, { column, direction: 'desc' })).toEqual([...ascending].reverse());
  });

  test('순서가 흔들리지 않도록 값이 같으면 방향과 상관없이 번호 오름차순으로 놓는다', () => {
    // Given
    const sameStatus = [buildIssue({ id: 5 }), buildIssue({ id: 2 })];

    // Then
    expect(sortNumbers(sameStatus, { column: 'status', direction: 'asc' })).toEqual([2, 5]);
    expect(sortNumbers(sameStatus, { column: 'status', direction: 'desc' })).toEqual([2, 5]);
  });

  test('보이는 날짜대로 놓이도록 마감 열은 열린 이슈의 마감일과 닫힌 이슈의 닫은 날을 함께 비교하고, 마감 없는 이슈는 늘 맨 뒤에 둔다', () => {
    // Given
    const mixed = [
      buildIssue({ id: 3 }),
      buildIssue({ id: 1, due: '2026-12-08' }),
      buildIssue({
        id: 2,
        due: '2026-12-20',
        status: 'DONE',
        closedAt: new Date(2026, 10, 3, 12).toISOString(),
      }),
    ];

    // Then
    expect(sortNumbers(mixed, { column: 'due', direction: 'asc' })).toEqual([2, 1, 3]);
    expect(sortNumbers(mixed, { column: 'due', direction: 'desc' })).toEqual([1, 2, 3]);
  });
});

describe('마감 칸 날짜', () => {
  test('닫은 날이 하루 밀려 보이지 않도록 닫힌 이슈는 닫은 시각의 로컬 날짜를 쓴다', () => {
    // Given: 한국 시간 11/3 새벽 0:30에 닫음 (UTC로는 11/2)
    const issue = buildIssue({
      id: 1,
      due: '2026-12-20',
      status: 'DONE',
      closedAt: '2026-11-02T15:30:00.000Z',
    });

    // Then
    expect(getIssueDueCellDate(issue)).toBe('2026-11-03');
  });

  test('열린 이슈는 마감일을 쓰고, 마감이 없으면 비운다', () => {
    expect(getIssueDueCellDate(buildIssue({ id: 1, due: '2026-12-08' }))).toBe('2026-12-08');
    expect(getIssueDueCellDate(buildIssue({ id: 2 }))).toBeNull();
  });
});
