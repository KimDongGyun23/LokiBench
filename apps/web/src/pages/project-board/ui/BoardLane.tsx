import type { Issue } from '@lokibench/shared/contracts';
import { ISSUE_STATUSES } from '@lokibench/shared/values';
import { useId } from 'react';

import type { BoardLane as BoardLaneModel } from '@/pages/project-board/model/board-lanes';
import { cn } from '@/shared/lib/cn';

import { BoardColumn } from './BoardColumn';
import { BoardLaneHeader } from './BoardLaneHeader';

interface BoardLaneProps {
  lane: BoardLaneModel;
  isCollapsed: boolean;
  onToggle: () => void;
  onAddIssue: () => void;
  onOpenIssue: (issueId: Issue['id']) => void;
}

/**
 * 마일스톤 하나(또는 미지정)의 레인을 머리와 상태 4열로 그린다.
 *
 * - 접으면 열의 높이를 0으로 줄이고, 줄어든 열은 키보드와 화면 읽기에서도 뺀다
 * - 높이 전환은 바뀔 때만 일어나서 처음 그릴 때는 접힌 채 바로 보인다
 *
 * @param props.lane 그릴 레인
 * @param props.isCollapsed 접혀 있는지
 * @param props.onToggle 머리를 누르면 부를 함수
 * @param props.onAddIssue [+ 이슈]를 누르면 부를 함수
 * @param props.onOpenIssue 카드를 누르면 부를 함수
 */
export function BoardLane({
  lane,
  isCollapsed,
  onToggle,
  onAddIssue,
  onOpenIssue,
}: BoardLaneProps) {
  const bodyId = useId();
  const title = lane.milestone?.title ?? '미지정';

  return (
    <section
      aria-label={title}
      className="bg-bg border-border overflow-hidden rounded-lg border"
    >
      <BoardLaneHeader
        lane={lane}
        title={title}
        isCollapsed={isCollapsed}
        bodyId={bodyId}
        onToggle={onToggle}
        onAddIssue={onAddIssue}
      />
      <div
        id={bodyId}
        aria-hidden={isCollapsed}
        inert={isCollapsed}
        className={cn(
          'grid transition-[grid-template-rows] duration-180 motion-reduce:transition-none',
          isCollapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="bg-lane border-border grid grid-cols-4 gap-2 border-t p-2.5">
            {ISSUE_STATUSES.map((status) => (
              <BoardColumn
                key={status}
                milestoneId={lane.milestone?.id ?? null}
                status={status}
                issues={lane.columns[status]}
                isEmptyLane={lane.totalCount === 0}
                onOpenIssue={onOpenIssue}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
