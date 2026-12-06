import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Tooltip } from './Tooltip';

describe('툴팁', () => {
  test('흐린 버튼을 왜 누를 수 없는지 알 수 있도록 마우스를 올리면 설명을 띄운다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <Tooltip content="열린 이슈 2개">
        <button
          type="button"
          aria-disabled
        >
          닫기
        </button>
      </Tooltip>,
    );

    // When
    await user.hover(screen.getByRole('button', { name: '닫기' }));

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('열린 이슈 2개');
  });

  test('누를 수 있는 버튼에 빈 설명이 뜨지 않도록 설명이 없으면 띄우지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <Tooltip content={undefined}>
        <button type="button">닫기</button>
      </Tooltip>,
    );

    // When
    await user.hover(screen.getByRole('button', { name: '닫기' }));
    await new Promise((resolve) => setTimeout(resolve, 400));

    // Then
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  test('키보드로만 쓰는 사람도 알 수 있도록 포커스가 가면 설명을 띄운다', async () => {
    // Given
    const user = userEvent.setup();
    render(
      <Tooltip content="열린 이슈 2개">
        <button
          type="button"
          aria-disabled
        >
          닫기
        </button>
      </Tooltip>,
    );

    // When
    await user.tab();

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('열린 이슈 2개');
    expect(screen.getByRole('button', { name: '닫기' })).toHaveAccessibleDescription(
      '열린 이슈 2개',
    );
  });
});
