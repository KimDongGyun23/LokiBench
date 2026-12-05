import type { Issue, Milestone } from '@lokibench/shared/contracts';

import { getIssueEditLock } from './get-issue-edit-lock';

/**
 * 테스트용 이슈를 만든다.
 */
function buildIssue(fields: Partial<Issue> = {}): Issue {
  return {
    id: 18,
    projectId: 1,
    number: 18,
    title: '상세 페이지 기록 버튼 개편',
    due: null,
    milestoneId: 7,
    status: 'IN_PROGRESS',
    statusChangedAt: '2026-10-20T00:00:00.000Z',
    createdAt: '2026-10-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 테스트용 마일스톤을 만든다.
 */
function buildMilestone(fields: Pick<Milestone, 'id' | 'title'> & Partial<Milestone>): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-10-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '책 상세 개편' }),
  buildMilestone({ id: 9, title: '저자 검색 고도화', closedAt: '2026-10-20T00:00:00.000Z' }),
];

describe('이슈 편집 잠김', () => {
  test('열린 마일스톤의 열린 이슈는 잠기지 않는다', () => {
    expect(getIssueEditLock({ issue: buildIssue(), milestones: MILESTONES })).toEqual({
      isDone: false,
      closedMilestone: undefined,
    });
  });

  test('끝난 이슈는 상태만 고칠 수 있도록 DONE이면 끝남으로 본다', () => {
    const lock = getIssueEditLock({
      issue: buildIssue({ status: 'DONE' }),
      milestones: MILESTONES,
    });
    expect(lock.isDone).toBe(true);
  });

  test('안내에 제목을 보일 수 있도록 든 마일스톤이 닫혔으면 그 마일스톤을 돌려준다', () => {
    const lock = getIssueEditLock({
      issue: buildIssue({ status: 'DONE', milestoneId: 9 }),
      milestones: MILESTONES,
    });
    expect(lock.closedMilestone?.title).toBe('저자 검색 고도화');
  });

  test('미지정 이슈는 마일스톤 때문에 잠기지 않는다', () => {
    const lock = getIssueEditLock({
      issue: buildIssue({ milestoneId: null }),
      milestones: MILESTONES,
    });
    expect(lock.closedMilestone).toBeUndefined();
  });
});
