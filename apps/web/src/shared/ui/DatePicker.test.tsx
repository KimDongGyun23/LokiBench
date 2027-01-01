import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DatePicker } from './DatePicker';

// 테스트의 오늘 (로컬 2026-11-28)
const TODAY = new Date(2026, 10, 28);

// 달력의 날짜 칸 이름 (예: 2026년 11월 1일)
const DAY_NAME = /^\d{4}년 \d{1,2}월 \d{1,2}일$/;

/**
 * 날짜 선택을 펼치고 달력을 돌려준다.
 */
async function openCalendar(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: /^마감/ }));
  return screen.getByRole('dialog', { name: '마감' });
}

describe('날짜 선택: 닫힌 모양', () => {
  test('값이 비어 있는 것을 알 수 있도록 값이 없으면 없음을 보여 준다', () => {
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={vi.fn()}
        today={TODAY}
      />,
    );

    expect(screen.getByRole('button', { name: /^마감/ })).toHaveTextContent('없음');
  });

  test('다른 해의 날짜를 올해로 읽지 않도록 올해가 아닌 값은 연도를 붙여 보여 준다', () => {
    render(
      <DatePicker
        label="마감"
        value="2025-12-20"
        onChange={vi.fn()}
        today={TODAY}
      />,
    );

    expect(screen.getByRole('button', { name: /^마감/ })).toHaveTextContent('2025/12/20');
  });

  test('스크린 리더도 오류를 알 수 있도록 설명으로 이은 요소를 트리거의 설명으로 읽는다', () => {
    // Given
    render(
      <>
        <DatePicker
          label="시작"
          value="2026-12-20"
          onChange={vi.fn()}
          today={TODAY}
          invalid
          describedBy="start-error"
        />
        <p id="start-error">시작은 마감보다 늦을 수 없습니다.</p>
      </>,
    );

    // Then
    expect(screen.getByRole('button', { name: /^시작/ })).toHaveAccessibleDescription(
      '시작은 마감보다 늦을 수 없습니다.',
    );
  });
});

describe('날짜 선택: 달력', () => {
  test('달마다 높이가 바뀌지 않도록 일요일부터 6주 42칸을 그린다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={vi.fn()}
        today={TODAY}
      />,
    );

    // When
    const calendar = await openCalendar(user);

    // Then: 2026년 11월 1일은 일요일
    const days = within(calendar).getAllByRole('button', { name: DAY_NAME });
    expect(days).toHaveLength(42);
    expect(days[0]).toHaveAccessibleName('2026년 11월 1일');
    expect(within(calendar).getByText('2026년 11월')).toBeInTheDocument();
  });

  test('주 단위로 읽히도록 1일이 일요일이 아닌 달은 그 주의 일요일부터 그린다', async () => {
    // Given: 2025년 12월 1일은 월요일
    const user = userEvent.setup();
    render(
      <DatePicker
        label="마감"
        value="2025-12-20"
        onChange={vi.fn()}
        today={TODAY}
      />,
    );

    // When
    const calendar = await openCalendar(user);

    // Then
    const days = within(calendar).getAllByRole('button', { name: DAY_NAME });
    expect(days[0]).toHaveAccessibleName('2025년 11월 30일');
    expect(days).toHaveLength(42);
  });

  test('고른 날 주변을 바로 볼 수 있도록 값이 있으면 그 값의 달로 연다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <DatePicker
        label="마감"
        value="2025-12-20"
        onChange={vi.fn()}
        today={TODAY}
      />,
    );

    // When
    const calendar = await openCalendar(user);

    // Then
    expect(within(calendar).getByText('2025년 12월')).toBeInTheDocument();
  });

  test('다음 달을 보며 고를 수 있도록 다음 달 버튼을 누르면 다음 달을 보여 준다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={vi.fn()}
        today={TODAY}
      />,
    );
    const calendar = await openCalendar(user);

    // When
    await user.click(within(calendar).getByRole('button', { name: '다음 달' }));

    // Then
    expect(within(calendar).getByText('2026년 12월')).toBeInTheDocument();
  });

  test('다른 달 날짜도 눌러서 고를 수 있다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={onChange}
        today={TODAY}
      />,
    );
    const calendar = await openCalendar(user);

    // When: 11월 달력의 마지막 칸
    await user.click(within(calendar).getByRole('button', { name: '2026년 12월 12일' }));

    // Then
    expect(onChange).toHaveBeenCalledWith('2026-12-12');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('[오늘]을 누르면 오늘 날짜를 고르고 닫는다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={onChange}
        today={TODAY}
      />,
    );
    const calendar = await openCalendar(user);

    // When
    await user.click(within(calendar).getByRole('button', { name: '오늘' }));

    // Then
    expect(onChange).toHaveBeenCalledWith('2026-11-28');
  });

  test('마감을 없앨 수 있도록 [지우기]를 누르면 null을 고른다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value="2026-12-01"
        onChange={onChange}
        today={TODAY}
      />,
    );
    const calendar = await openCalendar(user);

    // When
    await user.click(within(calendar).getByRole('button', { name: '지우기' }));

    // Then
    expect(onChange).toHaveBeenCalledWith(null);
  });

  test('마우스 없이도 고를 수 있도록 방향키로 옮기고 Enter로 고른다', async () => {
    // Given: 값이 없으면 오늘에서 시작
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={onChange}
        today={TODAY}
      />,
    );
    await openCalendar(user);

    // When: 오른쪽 하루, 아래 한 주
    await user.keyboard('{ArrowRight}{ArrowDown}{Enter}');

    // Then
    expect(onChange).toHaveBeenCalledWith('2026-12-06');
  });

  test.each([
    { key: '{Home}', value: '2026-11-25', expected: '2026-11-22', reason: '주의 처음(일요일)' },
    { key: '{End}', value: '2026-11-25', expected: '2026-11-28', reason: '주의 끝(토요일)' },
    { key: '{PageUp}', value: '2026-11-25', expected: '2026-10-25', reason: '한 달 전 같은 날' },
    { key: '{PageDown}', value: '2026-11-25', expected: '2026-12-25', reason: '한 달 뒤 같은 날' },
    {
      key: '{PageDown}',
      value: '2026-01-31',
      expected: '2026-02-28',
      reason: '그 날이 없는 달의 마지막 날',
    },
  ])(
    '멀리 있는 날도 키보드로 빨리 가도록 $value에서 $key는 $reason로 옮긴다',
    async ({ key, value, expected }) => {
      // Given
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <DatePicker
          label="마감"
          value={value}
          onChange={onChange}
          today={TODAY}
        />,
      );
      await openCalendar(user);

      // When
      await user.keyboard(`${key}{Enter}`);

      // Then
      expect(onChange).toHaveBeenCalledWith(expected);
    },
  );

  test('보이는 칸과 다른 날이 골라지지 않도록 달을 넘긴 뒤 Enter는 포커스가 있는 날을 고른다', async () => {
    // Given: 오늘은 11월 28일, 다음 달로 넘기고 Tab으로 날짜 칸에 들어감
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={onChange}
        today={TODAY}
      />,
    );
    await openCalendar(user);
    await user.click(screen.getByRole('button', { name: '다음 달' }));
    await user.tab();

    // When
    await user.keyboard('{Enter}');

    // Then: 포커스가 있던 12월 1일을 고름
    expect(onChange).toHaveBeenCalledWith('2026-12-01');
  });

  test('보던 달을 벗어나지 않도록 달을 넘긴 뒤 방향키는 포커스가 있는 날에서 옮긴다', async () => {
    // Given: 다음 달로 넘기고 Tab으로 12월 1일에 들어감
    const user = userEvent.setup();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={vi.fn()}
        today={TODAY}
      />,
    );
    const calendar = await openCalendar(user);
    await user.click(screen.getByRole('button', { name: '다음 달' }));
    await user.tab();

    // When
    await user.keyboard('{ArrowRight}');

    // Then
    expect(within(calendar).getByText('2026년 12월')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2026년 12월 2일' })).toHaveFocus();
  });

  test('이슈 폼이 함께 닫히지 않도록 펼친 채 ESC를 누르면 달력만 닫히고 바깥은 ESC를 받지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    const onOuterKeyDown = vi.fn();
    render(
      <div
        onKeyDown={(event) => {
          onOuterKeyDown(event.key);
        }}
      >
        <DatePicker
          label="마감"
          value={null}
          onChange={vi.fn()}
          today={TODAY}
        />
      </div>,
    );
    await openCalendar(user);

    // When
    await user.keyboard('{Escape}');

    // Then
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onOuterKeyDown).not.toHaveBeenCalledWith('Escape');
  });

  test('고르지 않은 날짜가 들어가지 않도록 달력을 연 Enter를 누르고 있어도 날짜를 고르지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={onChange}
        today={TODAY}
      />,
    );
    screen.getByRole('button', { name: /^마감/ }).focus();
    await user.keyboard('{Enter>}');
    const todayCell = screen.getByRole('button', { name: '2026년 11월 28일' });
    expect(todayCell).toHaveFocus();

    // When
    fireEvent.keyDown(todayCell, { key: 'Enter', repeat: true });

    // Then
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: '마감' })).toBeInTheDocument();
  });

  test('고른 뒤 달력이 다시 열리지 않도록 날짜 버튼은 누르고 있어 되풀이되는 Enter를 막는다', () => {
    // Given
    render(
      <DatePicker
        label="마감"
        value={null}
        onChange={vi.fn()}
        today={TODAY}
      />,
    );
    const trigger = screen.getByRole('button', { name: /^마감/ });

    // When
    const isHeldEnterAllowed = fireEvent.keyDown(trigger, { key: 'Enter', repeat: true });
    const isNewEnterAllowed = fireEvent.keyDown(trigger, { key: 'Enter' });

    // Then
    expect(isHeldEnterAllowed).toBe(false);
    expect(isNewEnterAllowed).toBe(true);
  });
});
