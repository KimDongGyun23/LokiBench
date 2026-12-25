import { buildIssue, buildMilestone, PROJECTS } from '@/pages/dashboard/test-data';

import { buildMilestoneProgressRows } from './milestone-progress';

describe('열린 마일스톤 진행률', () => {
  test('급한 묶음부터 보도록 열린 마일스톤만 마감 빠른 순, 마감 없는 것은 뒤, 같으면 id 순으로 둔다', () => {
    // Given
    const milestones = [
      buildMilestone({ id: 4, title: '마감 없음' }),
      buildMilestone({ id: 3, title: '12월 결산', projectId: 2, due: '2026-12-20' }),
      buildMilestone({ id: 2, title: '책 고르기', due: '2026-12-10' }),
      buildMilestone({ id: 1, title: '같은 마감', projectId: 3, due: '2026-12-20' }),
      buildMilestone({ id: 5, title: '닫힘', closedAt: '2026-12-01T03:00:00.000Z' }),
    ];

    // When
    const rows = buildMilestoneProgressRows({ milestones, issues: [], projects: PROJECTS });

    // Then
    expect(rows.map(({ milestone }) => milestone.id)).toEqual([2, 1, 3, 4]);
    expect(rows.map(({ project }) => project.name)).toEqual([
      '독서 기록',
      '블로그',
      '가계부',
      '독서 기록',
    ]);
  });

  test('얼마나 끝났는지 보이도록 Done 이슈 수와 전체 이슈 수를 센다', () => {
    // Given
    const milestones = [
      buildMilestone({ id: 7, title: '책 고르기' }),
      buildMilestone({ id: 8, title: '서평 쓰기' }),
    ];
    const closedAt = '2026-12-01T03:00:00.000Z';
    const issues = [
      buildIssue({ id: 1, title: '소설 고르기', milestoneId: 7, status: 'DONE', closedAt }),
      buildIssue({ id: 2, title: '에세이 고르기', milestoneId: 7, status: 'DONE', closedAt }),
      buildIssue({ id: 3, title: '도서관 예약', milestoneId: 7 }),
      buildIssue({ id: 4, title: '미지정 이슈' }),
    ];

    // When
    const rows = buildMilestoneProgressRows({ milestones, issues, projects: PROJECTS });

    // Then
    expect(rows.map(({ doneCount, totalCount }) => [doneCount, totalCount])).toEqual([
      [2, 3],
      [0, 0],
    ]);
  });
});
