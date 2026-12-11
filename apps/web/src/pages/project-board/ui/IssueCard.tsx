import { useDraggable } from '@dnd-kit/core';
import type { Issue } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/values';

import { cn } from '@/shared/lib/cn';
import { type DdayTone, formatDday } from '@/shared/lib/date';

// 마감 D-n 표기의 색 (오늘 마감과 지난 마감은 굵게)
const DDAY_TONE_CLASS: Record<DdayTone, string> = {
  normal: 'text-muted-fg',
  today: 'text-peach font-semibold',
  overdue: 'text-coral font-semibold',
};

// 카드와 끄는 카드 모양이 함께 쓰는 틀
const CARD_CLASS =
  'bg-bg border-border flex w-full flex-col gap-1 rounded-md border px-2.5 py-2 text-left';

interface IssueCardContentProps {
  issue: Issue;
}

/**
 * 카드 안의 제목과 번호, 마감 D-n을 그린다.
 */
function IssueCardContent({ issue: { number, title, due } }: IssueCardContentProps) {
  const dday = due === null ? null : formatDday({ due, today: new Date() });

  return (
    <>
      <span className="line-clamp-2 text-[12.5px] leading-snug font-medium">{title}</span>
      <span className="text-muted-fg flex items-center justify-between gap-2.5 text-[10.5px]">
        <span className="font-mono tabular-nums">#{number}</span>
        {dday && (
          <span className={cn('tabular-nums', DDAY_TONE_CLASS[dday.tone])}>{dday.label}</span>
        )}
      </span>
    </>
  );
}

interface IssueCardProps {
  issue: Issue;
  onOpen: (issueId: number) => void;
}

/**
 * 보드 열 안의 이슈 카드 하나를 그린다.
 *
 * - 1행은 제목(2줄 넘으면 말줄임), 2행은 번호와 마감 D-n (마감이 있을 때만)
 * - 끝난 이슈는 흐리게 보인다
 * - 끌 수 있고, 끄는 동안 원래 자리는 점선과 반투명으로 남는다 (끌기로 끝난 누름은 클릭이 아님)
 *
 * @param props.issue 그릴 이슈
 * @param props.onOpen 카드를 누르면 부를 함수 (이슈 id를 넘김)
 */
export function IssueCard({ issue, onOpen }: IssueCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: issue.id,
    data: issue,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onOpen(issue.id)}
      className={cn(
        CARD_CLASS,
        'hover:bg-raised cursor-pointer touch-none',
        issue.status === CLOSED_ISSUE_STATUS && 'opacity-55',
        isDragging && 'border-dashed opacity-45',
      )}
    >
      <IssueCardContent issue={issue} />
    </button>
  );
}

interface IssueCardGhostProps {
  issue: Issue;
}

/**
 * 끄는 동안 포인터를 따라다니는 카드 모양을 그린다. (살짝 기울이고 그림자)
 *
 * @param props.issue 끌고 있는 이슈
 */
export function IssueCardGhost({ issue }: IssueCardGhostProps) {
  return (
    <div
      className={cn(CARD_CLASS, '-rotate-2 cursor-grabbing shadow-[0_10px_24px_rgba(0,0,0,0.45)]')}
    >
      <IssueCardContent issue={issue} />
    </div>
  );
}
