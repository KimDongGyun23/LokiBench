import { isIssueClosed } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import { dayjs } from '@/shared/lib/dayjs';

interface PickDueByTomorrowParams {
  issues: Issue[];
  today: Date;
}

/**
 * 열린 이슈 중 마감이 내일 이하인 것을 고른다.
 *
 * - 마감이 지난 이슈도 닫힐 때까지 들어간다
 *
 * @param params.issues 모든 이슈
 * @param params.today 지금 시각
 * @returns 마감 빠른 순, 같으면 번호순으로 놓은 이슈
 */
export function pickDueByTomorrow({ issues, today }: PickDueByTomorrowParams): Issue[] {
  const tomorrow = dayjs(today).add(1, 'day').format('YYYY-MM-DD');

  return issues
    .flatMap((issue) =>
      !isIssueClosed(issue) && issue.due !== null && issue.due <= tomorrow
        ? [{ issue, due: issue.due }]
        : [],
    )
    .sort((a, b) => a.due.localeCompare(b.due) || a.issue.number - b.issue.number)
    .map(({ issue }) => issue);
}
