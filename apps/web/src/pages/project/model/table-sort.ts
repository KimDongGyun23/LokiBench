import { compareIssueStatus } from '@lokibench/shared/domain';

import { getIssueDueCellDate } from '@/entities/issue/lib/get-issue-due-cell-date';
import type { Issue } from '@/entities/issue/model/schema';
import type { ColumnSort } from '@/shared/ui/SortableHeader';

// 테이블에서 정렬할 수 있는 열
export const TABLE_SORT_COLUMNS = ['number', 'title', 'status', 'createdAt', 'due'] as const;
export type TableSortColumn = (typeof TABLE_SORT_COLUMNS)[number];

// 테이블의 정렬 기준
export type TableSort = ColumnSort<TableSortColumn>;

// 처음 보는 테이블의 정렬 (번호 오름차순)
export const DEFAULT_TABLE_SORT: TableSort = { column: 'number', direction: 'asc' };

// 열마다 두 이슈를 오름차순으로 비교하는 함수 (마감 열의 빈 값은 sortIssues가 따로 다룸)
const COMPARE_BY_COLUMN: Record<TableSortColumn, (a: Issue, b: Issue) => number> = {
  number: (a, b) => a.number - b.number,
  title: (a, b) => a.title.localeCompare(b.title, 'ko'),
  status: (a, b) => compareIssueStatus(a.status, b.status),
  createdAt: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  due: (a, b) => (getIssueDueCellDate(a) ?? '').localeCompare(getIssueDueCellDate(b) ?? ''),
};

/**
 * 이슈를 테이블 정렬 기준대로 늘어놓는다.
 *
 * - 값이 같으면 방향과 상관없이 번호 오름차순
 * - 마감 열에서 마감 칸이 빈 이슈는 방향과 상관없이 맨 뒤
 *
 * @param issues 이슈 목록 (바꾸지 않음)
 * @param sort 정렬 기준
 * @returns 정렬한 새 배열
 */
export function sortIssues(issues: Issue[], { column, direction }: TableSort): Issue[] {
  const sign = direction === 'asc' ? 1 : -1;

  return [...issues].sort((a, b) => {
    if (column === 'due') {
      const isAEmpty = getIssueDueCellDate(a) === null;
      const isBEmpty = getIssueDueCellDate(b) === null;
      if (isAEmpty !== isBEmpty) return isAEmpty ? 1 : -1;
    }
    return sign * COMPARE_BY_COLUMN[column](a, b) || a.number - b.number;
  });
}
