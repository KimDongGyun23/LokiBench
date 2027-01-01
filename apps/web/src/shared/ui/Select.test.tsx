import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Select, type SelectOption } from './Select';

// 마일스톤 고르기처럼 미지정, 구분선, 고를 수 없는 닫힌 항목이 섞인 목록
const OPTIONS: SelectOption<string>[] = [
  { value: 'none', label: '미지정' },
  { value: '1', label: '12월 정리', separatorBefore: true },
  { value: '2', label: '독서 목록 정리 (닫힘)', disabled: true },
  { value: '3', label: '태그 기능' },
];

describe('드롭다운', () => {
  test('지금 값을 펼친 목록에서도 알 수 있도록 고른 항목을 선택됨으로 표시한다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <Select
        label="마일스톤"
        value="1"
        options={OPTIONS}
        onChange={vi.fn()}
      />,
    );

    // When
    await user.click(screen.getByRole('combobox', { name: '마일스톤' }));

    // Then
    expect(screen.getByRole('option', { name: '12월 정리' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('option', { name: '태그 기능' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  test('항목을 고르면 그 값으로 onChange를 부른다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select
        label="마일스톤"
        value="none"
        options={OPTIONS}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('combobox', { name: '마일스톤' }));

    // When
    await user.click(screen.getByRole('option', { name: '태그 기능' }));

    // Then
    expect(onChange).toHaveBeenCalledWith('3');
  });

  test('닫힌 마일스톤에 열린 이슈를 넣지 않도록 고를 수 없는 항목은 눌러도 값이 그대로다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select
        label="마일스톤"
        value="none"
        options={OPTIONS}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('combobox', { name: '마일스톤' }));

    // When
    await user.click(screen.getByRole('option', { name: /독서 목록 정리/ }));

    // Then
    expect(onChange).not.toHaveBeenCalled();
  });

  test('빈 목록을 고장으로 보지 않도록 항목이 없으면 고를 항목 없음을 보여 준다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <Select
        label="마일스톤"
        value="none"
        options={[]}
        onChange={vi.fn()}
      />,
    );

    // When
    await user.click(screen.getByRole('combobox', { name: '마일스톤' }));

    // Then
    expect(screen.getByText('고를 항목 없음')).toBeInTheDocument();
  });

  test('이슈 폼이 함께 닫히지 않도록 펼친 채 ESC를 누르면 목록만 닫히고 바깥은 ESC를 받지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    const onOuterKeyDown = vi.fn();
    render(
      <div
        onKeyDown={(event) => {
          onOuterKeyDown(event.key);
        }}
      >
        <Select
          label="마일스톤"
          value="none"
          options={OPTIONS}
          onChange={vi.fn()}
        />
      </div>,
    );
    await user.click(screen.getByRole('combobox', { name: '마일스톤' }));

    // When
    await user.keyboard('{Escape}');

    // Then
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onOuterKeyDown).not.toHaveBeenCalledWith('Escape');
  });

  test.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])(
    '고르지 않은 항목이 들어가지 않도록 목록을 연 %s를 누르고 있어도 항목을 고르지 않는다',
    (_label, key) => {
      // Given
      const onChange = vi.fn();
      render(
        <Select
          label="마일스톤"
          value="none"
          options={OPTIONS}
          onChange={onChange}
        />,
      );
      fireEvent.keyDown(screen.getByRole('combobox', { name: '마일스톤' }), { key });
      const option = screen.getByRole('option', { name: '태그 기능' });

      // When
      fireEvent.keyDown(option, { key, repeat: true });

      // Then
      expect(onChange).not.toHaveBeenCalled();
      expect(option).toBeInTheDocument();
    },
  );

  test.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])(
    '고른 뒤 목록이 다시 펼쳐지지 않도록 누르고 있어 되풀이되는 %s로는 펼치지 않는다',
    (_label, key) => {
      // Given
      render(
        <Select
          label="마일스톤"
          value="none"
          options={OPTIONS}
          onChange={vi.fn()}
        />,
      );

      // When
      fireEvent.keyDown(screen.getByRole('combobox', { name: '마일스톤' }), { key, repeat: true });

      // Then
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    },
  );
});
