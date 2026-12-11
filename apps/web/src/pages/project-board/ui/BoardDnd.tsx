import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { type Issue, issueSchema, moveIssueRequestSchema } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { issueMutations } from '@/entities/issue/api/mutation-options';
import { ISSUE_ERROR_MESSAGES } from '@/entities/issue/model/constant';
import { DROP_REJECT_MESSAGE, judgeDrop } from '@/pages/project-board/model/board-drop';
import { ApiError } from '@/shared/api/api-client';
import { notify } from '@/shared/ui/toast/notify';

import { IssueCardGhost } from './IssueCard';

// 카드의 화면 읽기 설명 (끌기는 마우스만 되므로 키보드로 집는 기본 안내를 바꿈)
const CARD_SCREEN_READER_INSTRUCTIONS =
  '마우스로 끌어 다른 열이나 레인으로 옮깁니다. Enter를 누르면 이슈 수정 창이 열립니다.';

// 이만큼 넘게 움직여야 끌기로 봄 (그보다 짧은 누름은 카드 클릭)
const DRAG_START_DISTANCE_PX = 4;

interface BoardDndProps {
  children: ReactNode;
}

/**
 * 보드의 카드를 끌어 다른 열이나 레인에 놓을 수 있게 한다.
 *
 * - 카드는 이슈를, 열은 옮길 자리(상태, 마일스톤)를 dnd-kit의 data로 싣는다
 * - 놓을 수 없는 자리에 놓으면 카드는 제자리이고 이유를 긴 토스트로 알린다
 * - 같은 레인 같은 열에 놓으면 요청을 보내지 않는다
 * - 저장이 실패하면 카드는 원래 자리로 돌아가고(변경이 되돌림) 서버 문구로 알린다
 *
 * @param props.children 레인들
 */
export function BoardDnd({ children }: BoardDndProps) {
  const [draggingIssue, setDraggingIssue] = useState<Issue | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_START_DISTANCE_PX } }),
  );
  const { mutate: moveIssue } = useMutation(issueMutations.move());

  const handleDragStart = ({ active }: DragStartEvent) => {
    const issue = issueSchema.safeParse(active.data.current);
    setDraggingIssue(issue.success ? issue.data : null);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggingIssue(null);
    const issue = issueSchema.safeParse(active.data.current);
    const target = moveIssueRequestSchema.safeParse(over?.data.current);
    if (!issue.success || !target.success) return;

    const verdict = judgeDrop({ issue: issue.data, to: target.data });
    if (verdict === 'same') return;
    if (verdict !== 'allowed') {
      const message = DROP_REJECT_MESSAGE[verdict]({
        from: issue.data.status,
        to: target.data.status,
      });
      notify.error(message, { duration: 'long' });
      return;
    }

    moveIssue(
      { issue: issue.data, request: target.data },
      {
        onError: (error) => {
          const message = error instanceof ApiError ? ISSUE_ERROR_MESSAGES[error.code] : undefined;
          notify.error(message ?? '이슈를 옮기지 못했습니다. 다시 시도해 주세요.', {
            duration: 'long',
          });
        },
      },
    );
  };

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ screenReaderInstructions: { draggable: CARD_SCREEN_READER_INSTRUCTIONS } }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggingIssue(null)}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {draggingIssue && <IssueCardGhost issue={draggingIssue} />}
      </DragOverlay>
    </DndContext>
  );
}
