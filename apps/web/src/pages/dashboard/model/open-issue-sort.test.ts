import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/pages/dashboard/test-data';

import { DEFAULT_OPEN_ISSUE_SORT, type OpenIssueRow, sortOpenIssueRows } from './open-issue-sort';

const [BOOKS, BUDGET, BLOG] = PROJECT_MODELS;

// 정렬한 행의 번호만 꺼냄
function numbersOf(rows: OpenIssueRow[]): number[] {
  return rows.map(({ issue }) => issue.number);
}

describe('열린 이슈 표 정렬', () => {
  test('오늘 할 일을 고르도록 기본은 마감 오름차순이고 마감이 같으면 번호순이다', () => {
    // Given
    const rows: OpenIssueRow[] = [
      {
        issue: buildIssueModel({ id: 4, title: '가', due: '2026-12-12' }),
        project: BOOKS,
        milestone: null,
      },
      { issue: buildIssueModel({ id: 3, title: '나' }), project: BOOKS, milestone: null },
      {
        issue: buildIssueModel({ id: 2, title: '다', due: '2026-12-12' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 1, title: '라', due: '2026-12-15' }),
        project: BOOKS,
        milestone: null,
      },
    ];

    // When
    const sorted = sortOpenIssueRows(rows, DEFAULT_OPEN_ISSUE_SORT);

    // Then
    expect(DEFAULT_OPEN_ISSUE_SORT).toEqual({ column: 'due', direction: 'asc' });
    expect(numbersOf(sorted)).toEqual([2, 4, 1, 3]);
  });

  test('마감이 없는 일이 급한 일 사이에 끼지 않도록 내림차순에서도 마감 없는 행은 맨 뒤다', () => {
    // Given
    const rows: OpenIssueRow[] = [
      { issue: buildIssueModel({ id: 1, title: '가' }), project: BOOKS, milestone: null },
      {
        issue: buildIssueModel({ id: 2, title: '나', due: '2026-12-12' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 3, title: '다', due: '2026-12-15' }),
        project: BOOKS,
        milestone: null,
      },
    ];

    // When
    const sorted = sortOpenIssueRows(rows, { column: 'due', direction: 'desc' });

    // Then
    expect(numbersOf(sorted)).toEqual([3, 2, 1]);
  });

  test('미지정이 묶음 사이에 끼지 않도록 마일스톤 열에서는 두 방향 모두 미지정이 맨 뒤다', () => {
    // Given
    const rows: OpenIssueRow[] = [
      { issue: buildIssueModel({ id: 1, title: '가' }), project: BOOKS, milestone: null },
      {
        issue: buildIssueModel({ id: 2, title: '나' }),
        project: BOOKS,
        milestone: buildMilestoneModel({ id: 1, title: '책 고르기' }),
      },
      {
        issue: buildIssueModel({ id: 3, title: '다' }),
        project: BOOKS,
        milestone: buildMilestoneModel({ id: 2, title: '서평 쓰기' }),
      },
    ];

    // When
    const ascending = sortOpenIssueRows(rows, { column: 'milestone', direction: 'asc' });
    const descending = sortOpenIssueRows(rows, { column: 'milestone', direction: 'desc' });

    // Then
    expect(numbersOf(ascending)).toEqual([3, 2, 1]);
    expect(numbersOf(descending)).toEqual([2, 3, 1]);
  });

  test('이름으로 찾도록 프로젝트 열은 한국어 가나다순이다', () => {
    // Given
    const rows: OpenIssueRow[] = [
      { issue: buildIssueModel({ id: 1, title: '가' }), project: BLOG, milestone: null },
      { issue: buildIssueModel({ id: 2, title: '나' }), project: BOOKS, milestone: null },
      { issue: buildIssueModel({ id: 3, title: '다' }), project: BUDGET, milestone: null },
    ];

    // When
    const sorted = sortOpenIssueRows(rows, { column: 'project', direction: 'asc' });

    // Then: 가계부, 독서 기록, 블로그
    expect(numbersOf(sorted)).toEqual([3, 2, 1]);
  });

  test('일의 단계 순서로 보도록 상태 열은 상태 목록 순서다', () => {
    // Given
    const rows: OpenIssueRow[] = [
      {
        issue: buildIssueModel({ id: 1, title: '가', status: 'IN_REVIEW' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 2, title: '나', status: 'TODO' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 3, title: '다', status: 'IN_PROGRESS' }),
        project: BOOKS,
        milestone: null,
      },
    ];

    // When
    const sorted = sortOpenIssueRows(rows, { column: 'status', direction: 'asc' });

    // Then
    expect(numbersOf(sorted)).toEqual([2, 3, 1]);
  });

  test('값이 같은 행은 오늘 할 일 순서를 따르도록 마감 오름차순, 그다음 번호순이다', () => {
    // Given: 모두 같은 프로젝트
    const rows: OpenIssueRow[] = [
      { issue: buildIssueModel({ id: 3, title: '가' }), project: BOOKS, milestone: null },
      {
        issue: buildIssueModel({ id: 2, title: '나', due: '2026-12-20' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 1, title: '다', due: '2026-12-20' }),
        project: BOOKS,
        milestone: null,
      },
      {
        issue: buildIssueModel({ id: 4, title: '라', due: '2026-12-11' }),
        project: BOOKS,
        milestone: null,
      },
    ];

    // When
    const sorted = sortOpenIssueRows(rows, { column: 'project', direction: 'desc' });

    // Then
    expect(numbersOf(sorted)).toEqual([4, 1, 2, 3]);
  });
});
