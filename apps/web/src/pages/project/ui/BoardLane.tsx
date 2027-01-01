import { type ReactNode, useId } from 'react';

import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import type { BoardLane as BoardLaneModel } from '@/pages/project/model/build-board-lanes';
import { cn } from '@/shared/lib/cn';

import { BoardLaneHeader } from './BoardLaneHeader';

interface BoardLaneProps {
  lane: BoardLaneModel;
  isCollapsed: boolean;
  onToggle: () => void;
  onAddIssue: () => void;
  children: ReactNode;
}

/**
 * 마일스톤 하나(또는 미지정)의 레인을 머리와 접히는 몸통으로 그린다.
 *
 * - 접으면 몸통의 높이를 0으로 줄이고, 줄어든 몸통은 키보드와 화면 읽기에서도 뺀다
 * - 높이 전환은 바뀔 때만 일어나서 처음 그릴 때는 접힌 채 바로 보인다
 *
 * @param props.lane 그릴 레인
 * @param props.isCollapsed 접혀 있는지
 * @param props.onToggle 머리를 누르면 부를 함수
 * @param props.onAddIssue [+ 이슈]를 누르면 부를 함수
 * @param props.children 몸통에 그릴 내용 (보드의 상태 열이나 테이블의 표)
 */
export function BoardLane({ lane, isCollapsed, onToggle, onAddIssue, children }: BoardLaneProps) {
  const bodyId = useId();
  const title = lane.milestone?.title ?? NO_MILESTONE_LABEL;

  return (
    <section
      aria-label={title}
      className="bg-surface border-border overflow-hidden rounded-lg border"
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
        <div className="min-h-0 overflow-hidden">{children}</div>
      </div>
    </section>
  );
}
