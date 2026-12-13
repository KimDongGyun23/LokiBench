import { ChevronRight, Plus } from 'lucide-react';

import type { BoardLane } from '@/pages/project/model/board-lanes';
import { cn } from '@/shared/lib/cn';
import { formatMonthDay } from '@/shared/lib/date';
import { Button } from '@/shared/ui/Button';

interface BoardLaneHeaderProps {
  lane: BoardLane;
  title: string;
  isCollapsed: boolean;
  bodyId: string;
  onToggle: () => void;
  onAddIssue: () => void;
}

/**
 * 레인 머리를 그린다.
 *
 * - 왼쪽은 캐럿, 제목, 마감 괄호이고 오른쪽은 진행률 막대, 완료 / 전체, [+ 이슈]
 * - 머리를 누르면 접고 펴고, [+ 이슈]는 접기 버튼 밖에 둬서 눌러도 접히지 않는다
 * - 닫힌 마일스톤은 제목 뒤에 닫힘을 보이고, 이슈를 넣을 수 없어 [+ 이슈]를 두지 않는다
 *
 * @param props.lane 그릴 레인
 * @param props.title 레인 제목 (미지정이면 "미지정")
 * @param props.isCollapsed 접혀 있는지
 * @param props.bodyId 접고 펴는 몸통의 id
 * @param props.onToggle 머리를 누르면 부를 함수
 * @param props.onAddIssue [+ 이슈]를 누르면 부를 함수
 */
export function BoardLaneHeader({
  lane,
  title,
  isCollapsed,
  bodyId,
  onToggle,
  onAddIssue,
}: BoardLaneHeaderProps) {
  const { milestone, doneCount, totalCount } = lane;
  const percent = totalCount === 0 ? 0 : (doneCount / totalCount) * 100;
  const isClosed = milestone !== null && milestone.closedAt !== null;

  return (
    <div className="flex items-center gap-2 pr-2.5">
      <button
        type="button"
        aria-expanded={!isCollapsed}
        aria-controls={bodyId}
        onClick={onToggle}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-2.5 pl-3 text-left text-[13px]"
      >
        <ChevronRight
          aria-hidden
          className={cn(
            'text-muted-fg size-3.5 shrink-0 transition-transform duration-180 motion-reduce:transition-none',
            !isCollapsed && 'rotate-90',
          )}
        />
        <span className={cn('truncate font-semibold', milestone === null && 'text-muted-fg')}>
          {title}
        </span>
        {milestone?.due && (
          <span className="text-muted-fg shrink-0 tabular-nums">
            (~{formatMonthDay({ date: milestone.due, today: new Date() })})
          </span>
        )}
        {isClosed && <span className="text-muted-fg shrink-0 text-xs">닫힘</span>}
        <span className="ml-auto flex shrink-0 items-center gap-2.5">
          <span
            aria-hidden
            className="bg-muted h-1.5 w-30 overflow-hidden rounded-full"
          >
            <span
              className="bg-mint block h-full"
              style={{ width: `${percent}%` }}
            />
          </span>
          <span className="text-muted-fg w-14 text-right text-xs tabular-nums">
            {doneCount} / {totalCount}
          </span>
        </span>
      </button>
      {!isClosed && (
        <Button
          size="sm"
          onClick={onAddIssue}
          className="text-muted-fg shrink-0 border-transparent"
        >
          <Plus
            aria-hidden
            className="size-3.5"
          />
          이슈
        </Button>
      )}
    </div>
  );
}
