import { Dialog } from 'radix-ui';
import { type ReactNode, type RefObject, useRef } from 'react';

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  // 닫을 때 포커스를 돌려줄 곳 (여는 쪽이 적어 둠)
  returnFocusRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * 폼 하나를 화면 가운데 조금 위에 띄운다.
 *
 * - 닫기는 [취소], ESC, 바깥 클릭이고 바꾼 값은 확인 없이 버린다
 * - 처음 커서는 안의 폼이 정하고, 폼이 옮기지 않으면 창 자체에 둔다
 * - 창 안에서 눌린 키는 창 밖으로 올려보내지 않는다 (포털이어도 React 트리로는 여는 쪽까지 올라감)
 *
 * @param props.open 열려 있는지
 * @param props.onClose 창을 닫을 때 부를 함수
 * @param props.returnFocusRef 닫을 때 포커스를 돌려줄 곳
 * @param props.children 창 안에 그릴 폼 (제목은 Dialog.Title로 그림)
 */
export function FormDialog({ open, onClose, returnFocusRef, children }: FormDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) onClose();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          onKeyDown={(event) => event.stopPropagation()}
          onEscapeKeyDown={(event) => {
            // 안의 달력이나 드롭다운을 닫은 ESC를 누르고 있어도 창까지 닫히지 않게 함
            if (event.repeat) event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            contentRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            // Dialog는 Dialog.Trigger로만 포커스를 돌려서, 트리거 없이 여는 이 창은 직접 돌림
            event.preventDefault();
            returnFocusRef.current?.focus();
          }}
          className="bg-surface border-border fixed top-[12vh] left-1/2 z-50 w-120 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-xl border p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)] outline-none"
        >
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
