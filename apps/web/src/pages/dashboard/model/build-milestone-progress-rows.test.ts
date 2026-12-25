import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/pages/dashboard/test-data';

import { buildMilestoneProgressRows } from './build-milestone-progress-rows';

describe('열린 마일스톤 진행률', () => {
  test('보드와 같은 순서로 보이도록 열린 마일스톤만 서버가 보낸 순서 그대로 둔다', () => {
    // Given: 서버 순서 (마감 순이 아니어도 다시 정렬하지 않음을 보려고 섞어 둠)
    const milestones = [
      buildMilestoneModel({ id: 4, title: '마감 없음' }),
      buildMilestoneModel({ id: 3, title: '12월 결산', projectId: 2, due: '2026-12-20' }),
      buildMilestoneModel({ id: 5, title: '닫힘', closedAt: '2026-12-01T03:00:00.000Z' }),
      buildMilestoneModel({ id: 2, title: '책 고르기', due: '2026-12-10' }),
    ];

    // When
    const rows = buildMilestoneProgressRows({ milestones, issues: [], projects: PROJECT_MODELS });

    // Then
    expect(rows.map(({ milestone }) => milestone.id)).toEqual([4, 3, 2]);
    expect(rows.map(({ project }) => project.name)).toEqual(['독서 기록', '가계부', '독서 기록']);
  });

  test('얼마나 끝났는지 보이도록 Done 이슈 수와 전체 이슈 수를 센다', () => {
    // Given
    const milestones = [
      buildMilestoneModel({ id: 7, title: '책 고르기' }),
      buildMilestoneModel({ id: 8, title: '서평 쓰기' }),
    ];
    const closedAt = '2026-12-01T03:00:00.000Z';
    const issues = [
      buildIssueModel({ id: 1, title: '소설 고르기', milestoneId: 7, status: 'DONE', closedAt }),
      buildIssueModel({ id: 2, title: '에세이 고르기', milestoneId: 7, status: 'DONE', closedAt }),
      buildIssueModel({ id: 3, title: '도서관 예약', milestoneId: 7 }),
      buildIssueModel({ id: 4, title: '미지정 이슈' }),
    ];

    // When
    const rows = buildMilestoneProgressRows({ milestones, issues, projects: PROJECT_MODELS });

    // Then
    expect(rows.map(({ doneCount, totalCount }) => [doneCount, totalCount])).toEqual([
      [2, 3],
      [0, 0],
    ]);
  });
});
