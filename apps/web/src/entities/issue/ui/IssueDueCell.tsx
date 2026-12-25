import { isIssueClosed } from '@lokibench/shared/domain';
import { Check } from 'lucide-react';

import { getIssueDueCellDate } from '@/entities/issue/lib/get-issue-due-cell-date';
import type { Issue } from '@/entities/issue/model/schema';
import { formatMonthDay } from '@/shared/lib/date';
import { DdayText } from '@/shared/ui/DdayText';

interface IssueDueCellProps {
  issue: Issue;
}

/**
 * 이슈의 마감 칸을 그린다.
 *
 * - 닫힌 이슈는 체크와 닫은 날 M/D, 열린 이슈는 D-n (마감 날짜는 툴팁)
 * - 마감이 없는 열린 이슈는 비운다
 *
 * @param props.issue 이슈
 */
export function IssueDueCell({ issue }: IssueDueCellProps) {
  const date = getIssueDueCellDate(issue);
  if (date === null) return null;

  if (isIssueClosed(issue)) {
    return (
      <span className="text-muted-fg inline-flex items-center gap-1 tabular-nums">
        <Check
          aria-hidden
          className="size-3"
        />
        {formatMonthDay({ date, today: new Date() })}
      </span>
    );
  }

  return <DdayText due={date} />;
}
