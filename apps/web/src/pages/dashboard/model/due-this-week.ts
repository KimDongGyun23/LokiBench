import type { Issue } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/domain';

import { toDateOnly } from '@/shared/lib/date';

interface CountDueThisWeekParams {
  issues: Issue[];
  today: Date;
}

/**
 * 이번 주 안에 처리해야 하는 열린 이슈 수를 센다.
 *
 * - 이번 주는 오늘(로컬)이 속한 월요일부터 일요일까지
 * - 마감이 이미 지난 열린 이슈도 이번 주에 해야 할 일이라 센다
 *
 * @param params.issues 모든 이슈
 * @param params.today 오늘
 * @returns 마감이 이번 주 일요일 이하인 열린 이슈 수
 */
export function countDueThisWeek({ issues, today }: CountDueThisWeekParams): number {
  const sunday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7));
  const lastDay = toDateOnly(sunday);

  return issues.filter(
    ({ status, due }) => status !== CLOSED_ISSUE_STATUS && due !== null && due <= lastDay,
  ).length;
}
