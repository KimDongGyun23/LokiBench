import type { Issue } from '@/entities/issue/model/schema';

import { getIssueDueCellDate } from './get-issue-due-cell-date';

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
    statusChangedAt: new Date('2026-11-01T03:00:00.000Z'),
    createdAt: new Date('2026-11-01T03:00:00.000Z'),
    closedAt: null,
    ...fields,
  };
}

describe('마감 칸 날짜', () => {
  test('닫은 날이 하루 밀려 보이지 않도록 닫힌 이슈는 닫은 시각의 로컬 날짜를 쓴다', () => {
    // Given: 한국 시간 11/3 새벽 0:30에 닫음 (UTC로는 11/2)
    const issue = buildIssue({
      id: 1,
      due: '2026-12-20',
      status: 'DONE',
      closedAt: new Date('2026-11-02T15:30:00.000Z'),
    });

    // Then
    expect(getIssueDueCellDate(issue)).toBe('2026-11-03');
  });

  test('열린 이슈는 마감일을 쓰고, 마감이 없으면 비운다', () => {
    expect(getIssueDueCellDate(buildIssue({ id: 1, due: '2026-12-08' }))).toBe('2026-12-08');
    expect(getIssueDueCellDate(buildIssue({ id: 2 }))).toBeNull();
  });
});
