import type { Issue } from '@lokibench/shared/contracts';

import { summarizeMilestoneIssues } from './summarize-milestone-issues';

// 별점과 서평 마일스톤
const MILESTONE_ID = 7;

/**
 * 테스트용 이슈를 만든다. 번호, 상태, 마일스톤, 상태가 바뀐 시각만 정하고 나머지는 같은 값을 쓴다.
 */
function buildIssue({
  number,
  status,
  milestoneId = MILESTONE_ID,
  statusChangedAt = '2026-11-01T00:00:00.000Z',
}: Pick<Issue, 'number' | 'status'> & {
  milestoneId?: number | null;
  statusChangedAt?: string;
}): Issue {
  return {
    id: number,
    projectId: 1,
    number,
    title: `이슈 ${number}`,
    due: null,
    milestoneId,
    status,
    statusChangedAt,
    createdAt: '2026-11-01T00:00:00.000Z',
    closedAt: status === 'DONE' ? '2026-11-02T00:00:00.000Z' : null,
  };
}

describe('마일스톤 이슈 요약', () => {
  test('할 일부터 보이도록 상태 순서(할 일, 진행, 검토, 완료)로 놓는다', () => {
    // Given
    const issues = [
      buildIssue({ number: 2, status: 'DONE' }),
      buildIssue({ number: 5, status: 'TODO' }),
      buildIssue({ number: 1, status: 'IN_REVIEW' }),
      buildIssue({ number: 3, status: 'TODO' }),
    ];

    // When
    const summary = summarizeMilestoneIssues({ issues, milestoneId: MILESTONE_ID });

    // Then
    expect(summary.orderedIssues.map(({ number }) => number)).toEqual([3, 5, 1, 2]);
  });

  test('보드의 열과 같은 순서로 보이도록 같은 상태 안은 그 상태가 된 시각 순으로 놓는다', () => {
    // Given: 3번이 5번보다 늦게 할 일이 됨
    const issues = [
      buildIssue({ number: 3, status: 'TODO', statusChangedAt: '2026-11-03T00:00:00.000Z' }),
      buildIssue({ number: 5, status: 'TODO', statusChangedAt: '2026-11-02T00:00:00.000Z' }),
    ];

    // When
    const summary = summarizeMilestoneIssues({ issues, milestoneId: MILESTONE_ID });

    // Then
    expect(summary.orderedIssues.map(({ number }) => number)).toEqual([5, 3]);
  });

  test('보드의 열과 같은 순서로 보이도록 같은 시각에 바뀐 이슈는 id 순으로 놓는다', () => {
    // Given: 같은 시각에 할 일이 된 두 이슈
    const issues = [
      buildIssue({ number: 9, status: 'TODO' }),
      buildIssue({ number: 4, status: 'TODO' }),
    ];

    // When
    const summary = summarizeMilestoneIssues({ issues, milestoneId: MILESTONE_ID });

    // Then
    expect(summary.orderedIssues.map(({ id }) => id)).toEqual([4, 9]);
  });

  test('닫기 전에 남은 이슈를 알리도록 열린 이슈 번호를 오름차순으로 모은다', () => {
    // Given
    const issues = [
      buildIssue({ number: 2, status: 'DONE' }),
      buildIssue({ number: 5, status: 'TODO' }),
      buildIssue({ number: 1, status: 'IN_REVIEW' }),
      buildIssue({ number: 3, status: 'TODO' }),
    ];

    // When
    const summary = summarizeMilestoneIssues({ issues, milestoneId: MILESTONE_ID });

    // Then
    expect(summary.openIssueNumbers).toEqual([1, 3, 5]);
    expect(summary.doneCount).toBe(1);
    expect(summary.totalCount).toBe(4);
  });

  test('다른 마일스톤과 미지정 이슈는 세지 않는다', () => {
    // Given
    const issues = [
      buildIssue({ number: 1, status: 'DONE' }),
      buildIssue({ number: 2, status: 'TODO', milestoneId: 8 }),
      buildIssue({ number: 3, status: 'TODO', milestoneId: null }),
    ];

    // When
    const summary = summarizeMilestoneIssues({ issues, milestoneId: MILESTONE_ID });

    // Then
    expect(summary.orderedIssues.map(({ number }) => number)).toEqual([1]);
    expect(summary.totalCount).toBe(1);
    expect(summary.openIssueNumbers).toEqual([]);
  });
});
