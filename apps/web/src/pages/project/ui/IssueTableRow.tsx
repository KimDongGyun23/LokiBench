import type { Issue } from '@lokibench/shared/contracts';
import { isIssueClosed } from '@lokibench/shared/domain';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import { IssueDueCell } from '@/entities/issue/ui/IssueDueCell';
import { IssueNumber } from '@/entities/issue/ui/IssueNumber';
import { cn } from '@/shared/lib/cn';
import { formatMonthDay, toDateOnly } from '@/shared/lib/date';

interface IssueTableRowProps {
  issue: Issue;
  onOpen: (issueId: number) => void;
}

/**
 * 테이블의 이슈 한 줄을 그린다.
 *
 * - 행 어디를 눌러도 수정 창을 열고, 키보드로는 제목 버튼에서 Enter로 연다 (버튼 클릭이 행으로 올라감)
 * - 제목은 한 줄로 줄이고 전체 제목은 툴팁으로 보인다
 * - 닫힌 이슈는 흐리게 보인다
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
        isIssueClosed(issue) && 'opacity-55',
      )}
    >
      <td className="text-muted-fg text-center">
        <IssueNumber number={issue.number} />
      </td>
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
        <IssueDueCell issue={issue} />
      </td>
    </tr>
  );
}
