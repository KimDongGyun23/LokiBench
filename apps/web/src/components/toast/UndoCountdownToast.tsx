import { useEffect, useEffectEvent, useState } from 'react';

import { Button } from '@/components/Button';
import { formatCountdown } from '@/lib/format-countdown';

// 1초 (초가 바뀌는 순간에 다시 그림)
const SECOND_MS = 1000;

interface UndoCountdownToastProps {
  message: string;
  // 되돌릴 수 있는 마지막 시각 (epoch 밀리초)
  expiresAt: number;
  onUndo: () => void;
  onExpire: () => void;
}

/**
 * 되돌리기 버튼과 되돌릴 수 있는 남은 시간을 함께 보여 주는 토스트 내용을 그린다.
 *
 * - 남은 시간은 초가 바뀌는 순간에 맞춰 줄어든다
 * - 시간이 다 되면 onExpire를 한 번 부른다 (닫는 일은 부른 쪽이 함)
 * - 남은 시간은 timer 역할이라 스크린 리더가 1초마다 읽지 않는다
 *
 * @param props.message 보여 줄 문구
 * @param props.expiresAt 되돌릴 수 있는 마지막 시각 (epoch 밀리초)
 * @param props.onUndo 되돌리기를 눌렀을 때 부를 함수
 * @param props.onExpire 시간이 다 됐을 때 부를 함수
 */
export function UndoCountdownToast({
  message,
  expiresAt,
  onUndo,
  onExpire,
}: UndoCountdownToastProps) {
  const [now, setNow] = useState(() => Date.now());
  const remaining = expiresAt - now;

  // 부른 쪽이 그릴 때마다 새 onExpire를 넘겨도 시계가 다시 걸리지 않게 함
  const handleExpire = useEffectEvent(onExpire);

  useEffect(() => {
    // 시간이 다 됐으면 더 셀 것이 없음
    if (remaining <= 0) {
      handleExpire();
      return;
    }

    // 다음 초가 바뀌는 순간에 다시 그림
    const timer = setTimeout(() => setNow(Date.now()), remaining % SECOND_MS || SECOND_MS);
    return () => clearTimeout(timer);
  }, [remaining]);

  return (
    <div className="bg-primary text-primary-fg rounded-control-md flex w-(--width) items-center gap-3 px-4 py-3 text-[13px] shadow-lg">
      <span className="min-w-0 flex-1">{message}</span>
      <span
        role="timer"
        className="tabular-nums"
      >
        {formatCountdown(remaining)}
      </span>
      <Button
        size="sm"
        onClick={onUndo}
      >
        되돌리기
      </Button>
    </div>
  );
}
