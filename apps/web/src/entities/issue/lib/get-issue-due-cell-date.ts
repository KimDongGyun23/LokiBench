import { isIssueClosed } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import { dayjs } from '@/shared/lib/dayjs';

/**
 * 이슈의 마감 칸에 보일 날짜를 고른다.
 *
 * - 닫힌 이슈는 닫은 시각의 로컬 날짜, 열린 이슈는 마감일 (없으면 null)
 *
 * @param issue 이슈
 * @returns 날짜 문자열 (YYYY-MM-DD) 또는 null
 */
export function getIssueDueCellDate(issue: Issue): string | null {
  const { closedAt, due } = issue;
  const hasClosedDate = isIssueClosed(issue) && closedAt !== null;

  if (hasClosedDate) return dayjs(closedAt).format('YYYY-MM-DD');
  return due;
}
