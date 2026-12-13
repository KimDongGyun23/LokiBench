import { z } from 'zod';

import { DEFAULT_TABLE_SORT, TABLE_SORT_COLUMNS, type TableSort } from './table-sort';

// 저장한 테이블 정렬
const tableSortSchema = z.object({
  column: z.enum(TABLE_SORT_COLUMNS),
  direction: z.enum(['asc', 'desc']),
});

/**
 * 프로젝트의 테이블 정렬을 기억하는 저장소 키를 만든다.
 */
function toStorageKey(projectId: number): string {
  return `lokibench.table.sort.${projectId}`;
}

/**
 * 프로젝트에서 고른 테이블 정렬을 읽는다.
 *
 * - 저장한 값이 없거나 읽지 못하는 값이면 기본 정렬(번호 오름차순)로 본다
 *
 * @param projectId 프로젝트 id
 * @returns 정렬 기준
 */
export function readTableSort(projectId: number): TableSort {
  const stored = localStorage.getItem(toStorageKey(projectId));
  if (stored === null) return DEFAULT_TABLE_SORT;

  try {
    const parsed = tableSortSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : DEFAULT_TABLE_SORT;
  } catch {
    return DEFAULT_TABLE_SORT;
  }
}

// 테이블 정렬을 저장할 때 넘기는 값
interface WriteTableSortParams {
  projectId: number;
  sort: TableSort;
}

/**
 * 프로젝트에서 고른 테이블 정렬을 저장한다.
 *
 * - 저장소를 쓸 수 없으면(가득 참, 막힘) 저장하지 않고 넘어가서 이번 화면에서만 기억한다
 *
 * @param params.projectId 프로젝트 id
 * @param params.sort 정렬 기준
 */
export function writeTableSort({ projectId, sort }: WriteTableSortParams): void {
  try {
    localStorage.setItem(toStorageKey(projectId), JSON.stringify(sort));
  } catch {
    // 정렬은 화면에 이미 반영됐으므로 저장 실패는 알리지 않음
  }
}
