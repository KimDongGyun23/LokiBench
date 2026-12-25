import { buildIssueModel, PROJECT_MODELS } from '@/test/test-data';

import { pickStalledIssues } from './pick-stalled-issues';

const NOW = new Date(2026, 9, 25, 9);
const HOUR_MS = 60 * 60 * 1000;

// 지금 상태로 옮긴 지 주어진 시간이 지난 이슈
function issueStayed(
  id: number,
  status: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE',
  stayedHours: number,
) {
  return buildIssueModel({
    id,
    title: `서평 ${id}`,
    status,
    statusChangedAt: new Date(NOW.getTime() - stayedHours * HOUR_MS).toISOString(),
  });
}

describe('멈춘 이슈', () => {
  test('손대다 멈춘 일만 고르도록 진행, 검토 중이고 체류일이 7일 이상인 이슈를 준다', () => {
    // Given
    const issues = [
      issueStayed(1, 'IN_PROGRESS', 8 * 24),
      issueStayed(2, 'IN_REVIEW', 7 * 24),
      issueStayed(3, 'IN_PROGRESS', 6 * 24 + 23),
      issueStayed(4, 'TODO', 30 * 24),
      issueStayed(5, 'DONE', 30 * 24),
    ];

    // When
    const rows = pickStalledIssues({ issues, projects: PROJECT_MODELS, now: NOW });

    // Then
    expect(rows.map(({ issue, dwellDays }) => [issue.id, dwellDays])).toEqual([
      [1, 8],
      [2, 7],
    ]);
    expect(rows[0].project).toBe(PROJECT_MODELS[0]);
  });

  test('가장 오래 멈춘 일부터 보도록 체류일이 많은 순, 같으면 번호순으로 놓는다', () => {
    // Given
    const issues = [
      issueStayed(3, 'IN_PROGRESS', 9 * 24),
      issueStayed(2, 'IN_REVIEW', 9 * 24 + 5),
      issueStayed(1, 'IN_PROGRESS', 12 * 24),
      issueStayed(4, 'IN_PROGRESS', 7 * 24),
    ];

    // When
    const rows = pickStalledIssues({ issues, projects: PROJECT_MODELS, now: NOW });

    // Then
    expect(rows.map(({ issue }) => issue.id)).toEqual([1, 2, 3, 4]);
  });

  test('그릴 수 없는 줄이 생기지 않도록 프로젝트를 찾지 못한 이슈는 뺀다', () => {
    // Given
    const issues = [{ ...issueStayed(1, 'IN_PROGRESS', 8 * 24), projectId: 99 }];

    // When, Then
    expect(pickStalledIssues({ issues, projects: PROJECT_MODELS, now: NOW })).toEqual([]);
  });
});
