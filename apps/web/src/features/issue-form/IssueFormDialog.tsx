import { Dialog } from 'radix-ui';
import { useRef } from 'react';

import { EditIssueForm } from './EditIssueForm';
import { NewIssueForm } from './NewIssueForm';

// 이슈 폼을 여는 쪽이 넘기는 값
export type IssueFormTarget =
  | { kind: 'new'; projectId: number; milestoneId: number | null }
  | { kind: 'edit'; issueId: number };

interface IssueFormDialogProps {
  target: IssueFormTarget | null;
  onClose: () => void;
}

/**
 * 이슈를 새로 만들거나 고치는 폼을 화면 가운데 조금 위에 띄운다.
 *
 * - 닫기는 [취소], ESC, 바깥 클릭이고 바꾼 값은 확인 없이 버린다
 * - 펼친 드롭다운이나 달력이 있으면 ESC는 그것만 닫는다
 * - 처음 커서는 폼이 제목 칸에 둔다 (Dialog가 첫 칸으로 옮기지 않게 함)
 * - 제목을 고칠 수 없거나 아직 불러오는 중이면 포커스는 창 자체에 둔다 (창 밖에 남지 않게)
 * - 닫으면 열기 전에 포커스가 있던 곳(연 버튼)으로 돌려놓는다
 * - 창 안에서 눌린 키는 창 밖으로 올려보내지 않는다 (포털이어도 React 트리로는 여는 쪽 폼까지 올라감)
 *
 * @param props.target 새 이슈면 프로젝트와 마일스톤, 수정이면 이슈 id (null이면 닫힘)
 * @param props.onClose 폼을 닫을 때 부를 함수
 */
export function IssueFormDialog({ target, onClose }: IssueFormDialogProps) {
  // Dialog는 닫을 때 Dialog.Trigger로만 포커스를 돌려서, 트리거 없이 여는 이 폼은 연 곳을 따로 기억함
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // 닫히는 경우는 모두 버리고 닫기 ([취소], ESC, 바깥 클릭)
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  return (
    <Dialog.Root
      open={target !== null}
      onOpenChange={handleOpenChange}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          onKeyDown={(event) => event.stopPropagation()}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            returnFocusRef.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            contentRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusRef.current?.focus();
          }}
          className="bg-bg border-border fixed top-[12vh] left-1/2 z-50 w-120 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-xl border p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)] outline-none"
        >
          {/* 새 이슈 */}
          {target?.kind === 'new' && (
            <NewIssueForm
              projectId={target.projectId}
              milestoneId={target.milestoneId}
              onClose={onClose}
            />
          )}

          {/* 이슈 수정 */}
          {target?.kind === 'edit' && (
            <EditIssueForm
              issueId={target.issueId}
              onClose={onClose}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
