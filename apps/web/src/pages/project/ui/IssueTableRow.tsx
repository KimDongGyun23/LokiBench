import type { Issue } from '@lokibench/shared/contracts';
import { Check } from 'lucide-react';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import { getIssueDueCellDate } from '@/pages/project/model/table-sort';
import { DDAY_TONE_CLASS } from '@/pages/project/ui/dday-tone.constant';
import { cn } from '@/shared/lib/cn';
import { formatDday, formatMonthDay, toDateOnly } from '@/shared/lib/date';
import { Tooltip } from '@/shared/ui/Tooltip';

interface DueCellProps {
  issue: Issue;
  today: Date;
}

/**
 * 마감 칸을 그린다. 닫힌 이슈는 닫은 날, 열린 이슈는 D-n (마감 날짜는 툴팁)
 */
function DueCell({ issue, today }: DueCellProps) {
  const date = getIssueDueCellDate(issue);
  if (date === null) return null;

  if (issue.closedAt !== null) {
    return (
      <span className="text-muted-fg inline-flex items-center gap-1 tabular-nums">
        <Check
          aria-hidden
          className="size-3"
        />
        {formatMonthDay({ date, today })}
      </span>
    );
  }

  const dday = formatDday({ due: date, today });
  return (
    <Tooltip content={formatMonthDay({ date, today })}>
      <span className={cn('tabular-nums', DDAY_TONE_CLASS[dday.tone])}>{dday.label}</span>
    </Tooltip>
  );
}

interface IssueTableRowProps {
  issue: Issue;
  onOpen: (issueId: number) => void;
}

/**
 * 테이블의 이슈 한 줄을 그린다.
 *
 * - 행 어디를 눌러도 수정 창을 열고, 키보드로는 제목 버튼에서 Enter로 연다 (버튼 클릭이 행으로 올라감)
 * - 제목은 한 줄로 줄이고 전체 제목은 툴팁으로 보인다
 * - 끝난 이슈는 흐리게 보인다
 *
 * @param props.issue 그릴 이슈
 * @param props.onOpen 행을 누르면 부를 함수 (이슈 id를 넘김)
 */
export function IssueTableRow({ issue, onOpen }: IssueTableRowProps) {
  const today = new Date();

  return (
    <tr
      onClick={() => onOpen(issue.id)}
      className={cn(
        'border-border hover:bg-raised cursor-pointer border-t *:py-2',
        issue.closedAt !== null && 'opacity-55',
      )}
    >
      <td className="text-muted-fg text-center font-mono tabular-nums">#{issue.number}</td>
      <td className="pl-3.5">
        <button
          type="button"
          title={issue.title}
          className="focus-visible:ring-ring block max-w-full cursor-pointer truncate rounded-sm text-left font-medium outline-none focus-visible:ring-3"
        >
          {issue.title}
        </button>
      </td>
      <td className="text-center">{ISSUE_STATUS_LABEL[issue.status]}</td>
      <td className="text-muted-fg text-center tabular-nums">
        {formatMonthDay({ date: toDateOnly(new Date(issue.createdAt)), today })}
      </td>
      <td className="text-center">
        <DueCell
          issue={issue}
          today={today}
        />
      </td>
    </tr>
  );
}
