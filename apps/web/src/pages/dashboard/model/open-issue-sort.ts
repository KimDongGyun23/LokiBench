import { compareIssueStatus } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';
import type { ColumnSort } from '@/shared/ui/SortableHeader';

// 열린 이슈 표에서 정렬할 수 있는 열
export const OPEN_ISSUE_SORT_COLUMNS = [
  'number',
  'project',
  'title',
  'milestone',
  'status',
  'due',
] as const;
export type OpenIssueSortColumn = (typeof OPEN_ISSUE_SORT_COLUMNS)[number];

// 열린 이슈 표의 정렬 기준
export type OpenIssueSort = ColumnSort<OpenIssueSortColumn>;

// 처음 보는 표의 정렬 (오늘 할 일을 고르도록 마감 오름차순)
export const DEFAULT_OPEN_ISSUE_SORT: OpenIssueSort = { column: 'due', direction: 'asc' };

// 열린 이슈 표의 한 줄 (milestone이 null이면 미지정)
export interface OpenIssueRow {
  issue: Issue;
  project: Project;
  milestone: Milestone | null;
}

// 마감 오름차순 비교 (마감 없는 행은 뒤)
function compareDue(a: OpenIssueRow, b: OpenIssueRow): number {
  if (a.issue.due === b.issue.due) return 0;
  if (a.issue.due === null) return 1;
  if (b.issue.due === null) return -1;
  return a.issue.due.localeCompare(b.issue.due);
}

// 열마다 두 행을 오름차순으로 비교하는 함수 (빈 마감과 미지정은 sortOpenIssueRows가 따로 다룸)
const COMPARE_BY_COLUMN: Record<OpenIssueSortColumn, (a: OpenIssueRow, b: OpenIssueRow) => number> =
  {
    number: (a, b) => a.issue.number - b.issue.number,
    project: (a, b) => a.project.name.localeCompare(b.project.name, 'ko'),
    title: (a, b) => a.issue.title.localeCompare(b.issue.title, 'ko'),
    milestone: (a, b) => (a.milestone?.title ?? '').localeCompare(b.milestone?.title ?? '', 'ko'),
    status: (a, b) => compareIssueStatus(a.issue.status, b.issue.status),
    due: compareDue,
  };

// 방향과 상관없이 맨 뒤로 보낼 빈 값인지 (마감 열의 빈 마감, 마일스톤 열의 미지정)
function isEmptyCell(row: OpenIssueRow, column: OpenIssueSortColumn): boolean {
  if (column === 'due') return row.issue.due === null;
  if (column === 'milestone') return row.milestone === null;
  return false;
}

/**
 * 열린 이슈 표의 행을 정렬 기준대로 늘어놓는다.
 *
 * - 값이 같으면 방향과 상관없이 마감 오름차순(마감 없음은 뒤), 그다음 번호 오름차순
 * - 마감 열의 빈 마감, 마일스톤 열의 미지정은 방향과 상관없이 맨 뒤
 *
 * @param rows 행 목록 (바꾸지 않음)
 * @param sort 정렬 기준
 * @returns 정렬한 새 배열
 */
export function sortOpenIssueRows(rows: OpenIssueRow[], { column, direction }: OpenIssueSort) {
  const sign = direction === 'asc' ? 1 : -1;

  return [...rows].sort((a, b) => {
    const isAEmpty = isEmptyCell(a, column);
    const isBEmpty = isEmptyCell(b, column);
    if (isAEmpty !== isBEmpty) return isAEmpty ? 1 : -1;

    const columnOrder = sign * COMPARE_BY_COLUMN[column](a, b);
    const dueOrder = compareDue(a, b);
    const numberOrder = a.issue.number - b.issue.number;
    return columnOrder || dueOrder || numberOrder;
  });
}
