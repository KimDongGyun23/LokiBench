import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';

import { notify } from './notify';
import { Toaster } from './Toaster';

// 카운트다운과 sonner의 닫기는 다시 그려진 뒤에 다음 타이머를 걸어서, 시계를 잘게 나눠 그 사이마다 그리게 함
const MAX_STEP_MS = 100;

/**
 * 가짜 시계를 주어진 시간만큼 잘게 나눠 돌린다.
 */
function advance(ms: number): void {
  for (let left = ms; left > 0; left -= MAX_STEP_MS) {
    act(() => {
      vi.advanceTimersByTime(Math.min(left, MAX_STEP_MS));
    });
  }
}

beforeEach(() => {
  // sonner는 id로 닫을 때 다음 그리기 틀(requestAnimationFrame)에서 닫으므로 그것도 가짜 시계로 돌림
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  render(<Toaster />);
});

// sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
afterEach(() => {
  act(() => {
    toast.dismiss();
  });
  advance(1000);
  vi.useRealTimers();
});

describe('되돌리기 토스트', () => {
  test('방금 한 일을 바로 되돌릴 수 있도록 되돌리기를 누르면 onUndo를 한 번 부르고 토스트를 닫는다', () => {
    // Given
    const onUndo = vi.fn();
    act(() => {
      notify.withUndo({ message: '마일스톤 12월 정리 삭제됨', onUndo });
    });
    advance(100);

    // When
    fireEvent.click(screen.getByRole('button', { name: '되돌리기' }));
    advance(1000);

    // Then
    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByText('마일스톤 12월 정리 삭제됨')).not.toBeInTheDocument();
  });

  test('되돌릴 기회를 놓치지 않도록 완료 토스트보다 긴 5초 동안 남는다', () => {
    // Given
    act(() => {
      notify.withUndo({ message: '마일스톤 12월 정리 삭제됨', onUndo: vi.fn() });
    });

    // When
    advance(4900);

    // Then
    expect(screen.getByText('마일스톤 12월 정리 삭제됨')).toBeInTheDocument();

    // When
    advance(1000);

    // Then
    expect(screen.queryByText('마일스톤 12월 정리 삭제됨')).not.toBeInTheDocument();
  });
});

describe('되돌리기 카운트다운 토스트', () => {
  test('되돌릴 수 있는 시간을 알 수 있도록 남은 시간을 1초마다 줄여 보여 준다', () => {
    // Given
    act(() => {
      notify.withUndoCountdown({
        message: '상태를 완료로 바꿈',
        expiresAt: Date.now() + 300000,
        onUndo: vi.fn(),
      });
    });
    advance(100);
    expect(screen.getByRole('timer')).toHaveTextContent('5:00');

    // When
    advance(1000);

    // Then
    expect(screen.getByRole('timer')).toHaveTextContent('4:59');
  });

  test('되돌릴 수 없게 된 뒤에 버튼이 남지 않도록 되돌릴 수 있는 시각이 지나면 닫힌다', () => {
    // Given
    act(() => {
      notify.withUndoCountdown({
        message: '상태를 완료로 바꿈',
        expiresAt: Date.now() + 10000,
        onUndo: vi.fn(),
      });
    });
    advance(9000);
    expect(screen.getByText('상태를 완료로 바꿈')).toBeInTheDocument();

    // When
    advance(2000);

    // Then
    expect(screen.queryByText('상태를 완료로 바꿈')).not.toBeInTheDocument();
  });

  test('되돌리기를 누르면 onUndo를 한 번 부르고 토스트를 닫는다', () => {
    // Given
    const onUndo = vi.fn();
    act(() => {
      notify.withUndoCountdown({
        message: '상태를 완료로 바꿈',
        expiresAt: Date.now() + 300000,
        onUndo,
      });
    });
    advance(100);

    // When
    fireEvent.click(screen.getByRole('button', { name: '되돌리기' }));
    advance(1000);

    // Then
    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByText('상태를 완료로 바꿈')).not.toBeInTheDocument();
  });
});
