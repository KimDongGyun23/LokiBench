import { TriangleAlert } from 'lucide-react';
import { AlertDialog } from 'radix-ui';

import { Button } from './Button';

interface LeaveConfirmDialogProps {
  open: boolean;
  // 창을 닫고 쓰던 화면에 남음 ([계속 쓰기], ESC, 바깥 클릭)
  onStay: () => void;
  // 고친 내용을 버리고 가려던 화면으로 감
  onLeave: () => void;
}

/**
 * 저장하지 않은 내용이 있을 때 다른 화면으로 가도 되는지 묻는 창을 그린다.
 *
 * - 처음 포커스는 [계속 쓰기]라서 Enter를 눌러도 내용을 버리지 않는다
 * - ESC와 바깥 클릭도 [계속 쓰기]와 같다
 *
 * @param props.open 창을 보일지
 * @param props.onStay 쓰던 화면에 남을 때 부를 함수
 * @param props.onLeave 고친 내용을 버리고 이동할 때 부를 함수
 */
export function LeaveConfirmDialog({ open, onStay, onLeave }: LeaveConfirmDialogProps) {
  // 닫히는 경우는 모두 남는 쪽 ([계속 쓰기], ESC)
  const handleOpenChange = (next: boolean) => {
    if (!next) onStay();
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={handleOpenChange}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay
          onClick={onStay}
          className="fixed inset-0 z-50 bg-black/55"
        />
        <AlertDialog.Content className="bg-surface border-border fixed top-1/2 left-1/2 z-50 w-90 max-w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
          <div className="text-center">
            <div className="bg-muted mx-auto mb-3 grid size-10 place-items-center rounded-full">
              <TriangleAlert className="text-muted-fg size-5" />
            </div>
            <AlertDialog.Title className="text-[15px] font-semibold">
              저장하지 않은 내용이 있습니다
            </AlertDialog.Title>
            <AlertDialog.Description className="text-muted-fg mt-2 text-[13px]">
              버리고 이동하면 고친 내용이 사라집니다
            </AlertDialog.Description>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2">
            <AlertDialog.Cancel asChild>
              <Button>계속 쓰기</Button>
            </AlertDialog.Cancel>
            <Button
              variant="primary"
              onClick={onLeave}
            >
              버리고 이동
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
