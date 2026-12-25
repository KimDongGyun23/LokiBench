import { isIssueClosed } from '@lokibench/shared/domain';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

import type { Issue } from '@/entities/issue/model/schema';

// 월요일에 시작하는 주를 쓰려고 넣음 (기본 주는 일요일 시작)
dayjs.extend(isoWeek);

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
  const lastDay = dayjs(today).endOf('isoWeek').format('YYYY-MM-DD');

  const dueIssues = issues.filter(
    (issue) => !isIssueClosed(issue) && issue.due !== null && issue.due <= lastDay,
  );

  return dueIssues.length;
}
