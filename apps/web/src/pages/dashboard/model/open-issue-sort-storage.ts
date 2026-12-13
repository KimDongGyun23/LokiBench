import { z } from 'zod';

import {
  DEFAULT_OPEN_ISSUE_SORT,
  OPEN_ISSUE_SORT_COLUMNS,
  type OpenIssueSort,
} from './open-issue-sort';

// 정렬을 기억하는 저장소 키 (프로젝트 테이블과 따로)
const STORAGE_KEY = 'lokibench.dashboard.sort';

// 저장한 열린 이슈 표 정렬
const openIssueSortSchema = z.object({
  column: z.enum(OPEN_ISSUE_SORT_COLUMNS),
  direction: z.enum(['asc', 'desc']),
});

/**
 * 대시보드 열린 이슈 표에서 고른 정렬을 읽는다.
 *
 * - 저장한 값이 없거나 읽지 못하는 값이면 기본 정렬(마감 오름차순)로 본다
 *
 * @returns 정렬 기준
 */
export function readOpenIssueSort(): OpenIssueSort {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === null) return DEFAULT_OPEN_ISSUE_SORT;

  try {
    const parsed = openIssueSortSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : DEFAULT_OPEN_ISSUE_SORT;
  } catch {
    return DEFAULT_OPEN_ISSUE_SORT;
  }
}

/**
 * 대시보드 열린 이슈 표에서 고른 정렬을 저장한다.
 *
 * - 저장소를 쓸 수 없으면(가득 참, 막힘) 저장하지 않고 넘어가서 이번 화면에서만 기억한다
 *
 * @param sort 정렬 기준
 */
export function writeOpenIssueSort(sort: OpenIssueSort): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sort));
  } catch {
    // 정렬은 화면에 이미 반영됐으므로 저장 실패는 알리지 않음
  }
}
