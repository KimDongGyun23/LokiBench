import { act, fireEvent, render, screen } from '@testing-library/react';

import { UndoCountdownToast } from './UndoCountdownToast';

describe('되돌리기 카운트다운 토스트', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('되돌릴 수 있는 시간을 알 수 있도록 남은 시간을 1초마다 줄여 보여 준다', () => {
    // Given
    render(
      <UndoCountdownToast
        message="상태를 완료로 바꿈"
        expiresAt={Date.now() + 300000}
        onUndo={vi.fn()}
        onExpire={vi.fn()}
      />,
    );
    expect(screen.getByRole('timer')).toHaveTextContent('5:00');

    // When
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    // Then
    expect(screen.getByRole('timer')).toHaveTextContent('4:59');
  });

  test('되돌릴 수 없게 된 뒤에 버튼이 남지 않도록 시간이 다 되면 onExpire를 부른다', () => {
    // Given
    const onExpire = vi.fn();
    render(
      <UndoCountdownToast
        message="상태를 완료로 바꿈"
        expiresAt={Date.now() + 2000}
        onUndo={vi.fn()}
        onExpire={onExpire}
      />,
    );

    // When: 다시 그려진 뒤에 다음 타이머가 걸리므로 1초씩 돌림
    for (let second = 0; second < 2; second++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }

    // Then
    expect(onExpire).toHaveBeenCalledOnce();
  });

  test('되돌리기를 누르면 onUndo를 한 번 부른다', () => {
    // Given
    const onUndo = vi.fn();
    render(
      <UndoCountdownToast
        message="상태를 완료로 바꿈"
        expiresAt={Date.now() + 300000}
        onUndo={onUndo}
        onExpire={vi.fn()}
      />,
    );

    // When
    fireEvent.click(screen.getByRole('button', { name: '되돌리기' }));

    // Then
    expect(onUndo).toHaveBeenCalledOnce();
  });
});
