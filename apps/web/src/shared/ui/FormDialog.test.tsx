import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';

import { FormDialog } from './FormDialog';

/**
 * 버튼을 눌러 창을 여는 쪽을 흉내 내고, 창 밖에서 눌린 키를 받는다.
 */
function OpenerHarness({ onOuterKeyDown }: { onOuterKeyDown: () => void }) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  return (
    <div onKeyDown={onOuterKeyDown}>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen(true)}
      >
        창 열기
      </button>
      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        returnFocusRef={openerRef}
      >
        <Dialog.Title>독서 기록</Dialog.Title>
        <input aria-label="메모" />
      </FormDialog>
    </div>
  );
}

/**
 * 버튼을 눌러 창을 연다.
 */
async function openFromButton() {
  const user = userEvent.setup();
  const onOuterKeyDown = vi.fn();
  render(<OpenerHarness onOuterKeyDown={onOuterKeyDown} />);
  await user.click(screen.getByRole('button', { name: '창 열기' }));
  onOuterKeyDown.mockClear();
  return { user, onOuterKeyDown };
}

describe('폼 창', () => {
  test('안의 폼이 커서를 정하도록 첫 칸으로 옮기지 않고 창 자체에 포커스를 둔다', async () => {
    // Given, When
    await openFromButton();

    // Then
    const dialog = screen.getByRole('dialog', { name: '독서 기록' });
    await waitFor(() => expect(dialog).toHaveFocus());
  });

  test('닫은 뒤 하던 곳으로 돌아가도록 ESC로 닫으면 여는 쪽이 적어 둔 곳으로 포커스가 돌아간다', async () => {
    // Given
    const { user } = await openFromButton();

    // When
    await user.keyboard('{Escape}');

    // Then
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '창 열기' })).toHaveFocus());
  });

  test('쓰던 글이 사라지지 않도록 안의 달력을 닫은 ESC를 누르고 있어도 창은 닫히지 않는다', async () => {
    // Given
    await openFromButton();
    const dialog = screen.getByRole('dialog', { name: '독서 기록' });

    // When: 달력이 첫 ESC를 받고, 되풀이되는 ESC부터 창에 닿음
    fireEvent.keyDown(dialog, { key: 'Escape', repeat: true });

    // Then
    expect(dialog).toBeInTheDocument();
  });

  test('여는 쪽의 단축키가 함께 동작하지 않도록 창 안에서 누른 키는 창 밖으로 올라가지 않는다', async () => {
    // Given
    const { user, onOuterKeyDown } = await openFromButton();

    // When
    await user.type(screen.getByRole('textbox', { name: '메모' }), '가');

    // Then
    expect(onOuterKeyDown).not.toHaveBeenCalled();
  });
});
