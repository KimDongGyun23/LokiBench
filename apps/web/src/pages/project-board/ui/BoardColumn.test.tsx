import { DndContext, useDndContext } from '@dnd-kit/core';
import { render, screen } from '@testing-library/react';

import { dropTargetSchema } from '@/pages/project-board/model/board-drop';

import { BoardColumn } from './BoardColumn';

/**
 * 끌기 영역에 등록된 열이 싣는 값을 끌기가 읽는 스키마로 읽어 적는다. (읽지 못하면 null)
 */
function DroppableDataProbe() {
  const { droppableContainers } = useDndContext();
  const targets = [...droppableContainers.values()].map(
    (container) => dropTargetSchema.safeParse(container.data.current).data ?? null,
  );

  return <output aria-label="놓을 자리">{JSON.stringify(targets)}</output>;
}

describe('놓을 자리', () => {
  test('놓은 카드가 조용히 무시되지 않도록 열은 끌기가 읽는 모양으로 자기 상태와 레인의 마일스톤을 싣는다', async () => {
    // Given, When
    render(
      <DndContext>
        <BoardColumn
          milestoneId={7}
          status="IN_REVIEW"
          issues={[]}
          isEmptyLane={false}
          onOpenIssue={() => {}}
        />
        <DroppableDataProbe />
      </DndContext>,
    );

    // Then
    expect(await screen.findByText('[{"status":"IN_REVIEW","milestoneId":7}]')).toBeInTheDocument();
  });
});
