import type { Milestone } from '@lokibench/shared/contracts';

import { countMilestonesByFilter, filterMilestones } from './filter-milestones';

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

// 서버 순서 (열린 것 다음 닫힌 것)
const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '가계부 카테고리 정리' }),
  buildMilestone({ id: 8, title: '블로그 댓글 버그 수정' }),
  buildMilestone({ id: 9, title: '독서 기록 검색', closedAt: '2026-10-20T00:00:00.000Z' }),
];

describe('마일스톤 필터', () => {
  test('표 순서가 서버와 같도록 거른 결과도 받은 순서를 그대로 지킨다', () => {
    // When
    const openMilestones = filterMilestones({ milestones: MILESTONES, filter: 'open' });
    const closedMilestones = filterMilestones({ milestones: MILESTONES, filter: 'closed' });
    const allMilestones = filterMilestones({ milestones: MILESTONES, filter: 'all' });

    // Then
    expect(openMilestones.map(({ id }) => id)).toEqual([7, 8]);
    expect(closedMilestones.map(({ id }) => id)).toEqual([9]);
    expect(allMilestones.map(({ id }) => id)).toEqual([7, 8, 9]);
  });

  test('필터 옆 개수가 거른 표의 줄 수와 맞도록 같은 기준으로 센다', () => {
    // When
    const counts = countMilestonesByFilter({ milestones: MILESTONES });

    // Then
    expect(counts).toEqual({ all: 3, open: 2, closed: 1 });
  });

  test('받기 전 목록도 0으로 보이도록 빈 목록은 모두 0개로 센다', () => {
    // When
    const counts = countMilestonesByFilter({ milestones: [] });

    // Then
    expect(counts).toEqual({ all: 0, open: 0, closed: 0 });
  });
});
