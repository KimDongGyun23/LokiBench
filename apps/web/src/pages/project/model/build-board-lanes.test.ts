import type { Issue } from '@/entities/issue/model/schema';
import type { Milestone } from '@/entities/milestone/model/types';

import { buildBoardLanes } from './build-board-lanes';

/**
 * 테스트용 마일스톤을 만든다. id, 마감, 만든 시각, 닫힌 시각만 정하고 나머지는 같은 값을 쓴다.
 */
function buildMilestone({
  id,
  due = null,
  createdAt = new Date('2026-11-01T00:00:00.000Z'),
  closedAt = null,
}: Pick<Milestone, 'id'> & Partial<Pick<Milestone, 'due' | 'createdAt' | 'closedAt'>>): Milestone {
  return {
    id,
    projectId: 1,
    title: `독서 기록 ${id}`,
    startDate: null,
    due,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt,
    closedAt,
  };
}

/**
 * 테스트용 이슈를 만든다. id, 상태, 마일스톤, 상태가 바뀐 시각만 정하고 나머지는 같은 값을 쓴다.
 */
function buildIssue({
  id,
  status = 'TODO',
  milestoneId = null,
  statusChangedAt = new Date('2026-11-01T00:00:00.000Z'),
}: Pick<Issue, 'id'> & Partial<Pick<Issue, 'status' | 'milestoneId' | 'statusChangedAt'>>): Issue {
  return {
    id,
    projectId: 1,
    number: id,
    title: `책 ${id}권 읽기`,
    due: null,
    milestoneId,
    status,
    statusChangedAt,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    closedAt: status === 'DONE' ? new Date('2026-11-02T00:00:00.000Z') : null,
  };
}

describe('보드 레인 순서', () => {
  test('보드와 다른 화면의 순서가 같도록 열린 마일스톤은 서버가 보낸 순서 그대로 놓고 미지정은 맨 뒤에 둔다', () => {
    // Given: 서버 순서 (마감 순이 아니어도 다시 정렬하지 않음을 보려고 섞어 둠)
    const milestones = [
      buildMilestone({ id: 3, due: '2026-12-20' }),
      buildMilestone({ id: 1 }),
      buildMilestone({ id: 2, due: '2026-12-01' }),
    ];
    const issues = [buildIssue({ id: 1 })];

    // When
    const lanes = buildBoardLanes({ milestones, issues });

    // Then
    expect(lanes.map(({ key }) => key)).toEqual(['m3', 'm1', 'm2', 'none']);
  });

  test('끝난 계획이 보드를 차지하지 않도록 닫힌 마일스톤은 레인을 만들지 않는다', () => {
    // Given
    const milestones = [
      buildMilestone({ id: 1 }),
      buildMilestone({ id: 2, closedAt: new Date('2026-11-20T00:00:00.000Z') }),
    ];

    // When
    const lanes = buildBoardLanes({ milestones, issues: [] });

    // Then
    expect(lanes.map(({ key }) => key)).toEqual(['m1']);
  });

  test('빈 칸만 늘지 않도록 미지정 이슈가 없으면 미지정 레인을 만들지 않는다', () => {
    // Given
    const milestones = [buildMilestone({ id: 1 })];
    const issues = [buildIssue({ id: 1, milestoneId: 1 })];

    // When
    const lanes = buildBoardLanes({ milestones, issues });

    // Then
    expect(lanes.map(({ key }) => key)).toEqual(['m1']);
  });
});

describe('닫힌 마일스톤까지 볼 때', () => {
  test('지나온 기록을 뒤에 모아 보도록 열린 레인, 미지정, 닫힌 레인 순으로 놓고 각 묶음 안은 서버 순서를 지킨다', () => {
    // Given: 서버 순서
    const milestones = [
      buildMilestone({ id: 2 }),
      buildMilestone({ id: 1, due: '2026-12-10' }),
      buildMilestone({ id: 3, closedAt: new Date('2026-11-20T00:00:00.000Z') }),
      buildMilestone({ id: 4, closedAt: new Date('2026-11-25T00:00:00.000Z') }),
    ];
    const issues = [buildIssue({ id: 1 })];

    // When
    const lanes = buildBoardLanes({ milestones, issues, shouldIncludeClosed: true });

    // Then
    expect(lanes.map(({ key }) => key)).toEqual(['m2', 'm1', 'none', 'm3', 'm4']);
  });
});

describe('보드 레인 안 열', () => {
  test('그 상태로 들어온 순서가 보이도록 열 안은 상태가 바뀐 시각 순으로 놓는다', () => {
    // Given
    const issues = [
      buildIssue({ id: 1, statusChangedAt: new Date('2026-11-03T00:00:00.000Z') }),
      buildIssue({ id: 2, statusChangedAt: new Date('2026-11-02T00:00:00.000Z') }),
    ];

    // When
    const [lane] = buildBoardLanes({ milestones: [], issues });

    // Then
    expect(lane.columns.TODO.map(({ id }) => id)).toEqual([2, 1]);
  });

  test('서버 목록과 열 순서가 같도록 같은 시각에 바뀐 이슈는 id 순으로 놓는다', () => {
    // Given
    const issues = [buildIssue({ id: 9 }), buildIssue({ id: 4 })];

    // When
    const [lane] = buildBoardLanes({ milestones: [], issues });

    // Then
    expect(lane.columns.TODO.map(({ id }) => id)).toEqual([4, 9]);
  });

  test('레인 머리에 진행률을 보이도록 상태별 열과 완료 수, 전체 수를 함께 만든다', () => {
    // Given
    const milestones = [buildMilestone({ id: 1 })];
    const issues = [
      buildIssue({ id: 1, milestoneId: 1, status: 'IN_REVIEW' }),
      buildIssue({ id: 2, milestoneId: 1, status: 'DONE' }),
      buildIssue({ id: 3, milestoneId: 1, status: 'TODO' }),
    ];

    // When
    const [lane] = buildBoardLanes({ milestones, issues });

    // Then
    expect(lane).toMatchObject({ doneCount: 1, totalCount: 3 });
    expect(lane.columns.IN_PROGRESS).toEqual([]);
    expect(lane.columns.IN_REVIEW.map(({ id }) => id)).toEqual([1]);
  });
});
