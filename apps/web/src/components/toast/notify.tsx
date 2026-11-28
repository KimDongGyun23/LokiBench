import { toast } from 'sonner';

import { UndoCountdownToast } from './UndoCountdownToast';

// 토스트가 떠 있는 시간 단계. 짧은 완료 문구는 short, 길수록 medium, long을 씀
const TOAST_DURATION_MS = {
  short: 3000,
  medium: 5000,
  long: 8000,
} as const;

// 토스트가 떠 있는 시간 단계의 이름
type ToastDuration = keyof typeof TOAST_DURATION_MS;

const DEFAULT_DURATION: ToastDuration = 'short';

interface NotifyOptions {
  duration?: ToastDuration;
}

// 되돌리기 토스트를 띄울 때 넘기는 값
interface WithUndoParams {
  message: string;
  onUndo: () => void;
}

// 남은 시간이 보이는 되돌리기 토스트를 띄울 때 넘기는 값
interface WithUndoCountdownParams extends WithUndoParams {
  // 되돌릴 수 있는 마지막 시각 (epoch 밀리초)
  expiresAt: number;
}

/**
 * 어느 화면에서나 토스트를 띄우는 입구.
 *
 * - success는 초록 체크 아이콘, error는 빨간 경고 아이콘으로 뜬다
 * - 떠 있는 시간은 short(3초), medium(5초), long(8초) 중에서 고르고 기본은 short다
 * - 화면에 보이려면 앱에 Toaster가 한 번 놓여 있어야 한다
 */
export const notify = {
  /**
   * 완료 토스트를 띄운다. (초록 체크 아이콘)
   *
   * @param message 보여 줄 문구
   * @param options.duration 떠 있는 시간 단계. 기본 short
   */
  success(message: string, options: NotifyOptions = {}): void {
    toast.success(message, {
      duration: TOAST_DURATION_MS[options.duration ?? DEFAULT_DURATION],
    });
  },

  /**
   * 오류 토스트를 띄운다. (빨간 경고 아이콘)
   *
   * @param message 보여 줄 문구
   * @param options.duration 떠 있는 시간 단계. 기본 short
   */
  error(message: string, options: NotifyOptions = {}): void {
    toast.error(message, {
      duration: TOAST_DURATION_MS[options.duration ?? DEFAULT_DURATION],
    });
  },

  /**
   * 되돌리기 버튼이 있는 토스트를 5초 동안 띄운다. 누르면 토스트가 닫히고 onUndo를 부른다.
   *
   * @param params.message 보여 줄 문구
   * @param params.onUndo 되돌리기를 눌렀을 때 부를 함수
   */
  withUndo({ message, onUndo }: WithUndoParams): void {
    toast(message, {
      duration: TOAST_DURATION_MS.medium,
      action: { label: '되돌리기', onClick: onUndo },
    });
  },

  /**
   * 되돌리기 버튼과 남은 시간이 보이는 토스트를 되돌릴 수 있는 시각까지 띄운다.
   *
   * - 누르면 토스트가 닫히고 onUndo를 부른다
   * - 시간이 다 되면 스스로 닫히고, 마우스를 올려도 멈추지 않는다
   *
   * @param params.message 보여 줄 문구
   * @param params.expiresAt 되돌릴 수 있는 마지막 시각 (epoch 밀리초)
   * @param params.onUndo 되돌리기를 눌렀을 때 부를 함수
   */
  withUndoCountdown({ message, expiresAt, onUndo }: WithUndoCountdownParams): void {
    toast.custom(
      (id) => (
        <UndoCountdownToast
          message={message}
          expiresAt={expiresAt}
          onUndo={() => {
            toast.dismiss(id);
            onUndo();
          }}
          onExpire={() => toast.dismiss(id)}
        />
      ),
      // 닫는 시각은 카운트다운이 정하므로 sonner의 자동 닫힘은 쓰지 않음
      { duration: Infinity },
    );
  },
};
