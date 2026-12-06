import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LeaveConfirmDialog } from './LeaveConfirmDialog';

/**
 * 열린 확인 창을 그리고, 남기와 떠나기에 넘긴 함수를 돌려준다.
 */
function renderOpenDialog() {
  const onStay = vi.fn();
  const onLeave = vi.fn();
  render(
    <LeaveConfirmDialog
      open
      onStay={onStay}
      onLeave={onLeave}
    />,
  );
  return { onStay, onLeave };
}

describe('이탈 확인 창', () => {
  test('무엇을 잃는지 알 수 있도록 저장하지 않은 내용이 사라진다고 알린다', () => {
    // Given, When
    renderOpenDialog();

    // Then
    expect(
      screen.getByRole('alertdialog', { name: '저장하지 않은 내용이 있습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByText('버리고 이동하면 고친 내용이 사라집니다')).toBeInTheDocument();
  });

  test('Enter를 눌러도 내용을 버리지 않도록 처음 포커스는 [계속 쓰기]에 둔다', () => {
    // Given, When
    renderOpenDialog();

    // Then
    expect(screen.getByRole('button', { name: '계속 쓰기' })).toHaveFocus();
  });

  test('[계속 쓰기]를 누르면 쓰던 화면에 남는다', async () => {
    // Given
    const user = userEvent.setup();
    const { onStay, onLeave } = renderOpenDialog();

    // When
    await user.click(screen.getByRole('button', { name: '계속 쓰기' }));

    // Then
    expect(onStay).toHaveBeenCalledOnce();
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('ESC를 누르면 쓰던 화면에 남는다', async () => {
    // Given
    const user = userEvent.setup();
    const { onStay, onLeave } = renderOpenDialog();

    // When
    await user.keyboard('{Escape}');

    // Then
    expect(onStay).toHaveBeenCalledOnce();
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('창 바깥을 누르면 쓰던 화면에 남는다', async () => {
    // Given
    const user = userEvent.setup();
    const { onStay, onLeave } = renderOpenDialog();
    const overlay = screen.getByRole('alertdialog').previousElementSibling;

    // When
    if (overlay) await user.click(overlay);

    // Then
    expect(overlay).not.toBeNull();
    expect(onStay).toHaveBeenCalledOnce();
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('버리고 가는 이동이 다시 취소되지 않도록 [버리고 이동]은 떠나기만 부른다', async () => {
    // Given
    const user = userEvent.setup();
    const { onStay, onLeave } = renderOpenDialog();

    // When
    await user.click(screen.getByRole('button', { name: '버리고 이동' }));

    // Then
    expect(onLeave).toHaveBeenCalledOnce();
    expect(onStay).not.toHaveBeenCalled();
  });
});
