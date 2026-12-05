import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, RouterProvider, useNavigate } from 'react-router';

import { useLeaveGuard } from './useLeaveGuard';

interface EditorPageProps {
  isDirty: boolean;
}

/**
 * 편집 중인 화면을 흉내 낸다. 이탈 확인을 걸고, 다른 화면으로 가는 링크와 저장 버튼을 둔다.
 *
 * - 확인 창 대신 막힘 표시와 [남기] [떠나기] 버튼을 두어 훅이 돌려준 값만 검사한다
 */
function EditorPage({ isDirty }: EditorPageProps) {
  const navigate = useNavigate();
  const { dialogProps, allowNextNavigation } = useLeaveGuard({ isDirty });

  // 저장이 성공한 뒤 상세로 가는 흐름
  const handleSaved = () => {
    allowNextNavigation();
    void navigate('/other');
  };

  return (
    <>
      <h1>편집</h1>
      <Link to="/other">마일스톤 관리</Link>
      <button
        type="button"
        onClick={handleSaved}
      >
        저장
      </button>
      {dialogProps.open && (
        <div role="status">
          막힘
          <button
            type="button"
            onClick={dialogProps.onStay}
          >
            남기
          </button>
          <button
            type="button"
            onClick={dialogProps.onLeave}
          >
            떠나기
          </button>
        </div>
      )}
    </>
  );
}

/**
 * 편집 화면과 다른 화면 둘만 있는 앱을 그린다.
 */
function renderEditor({ isDirty }: EditorPageProps) {
  const router = createMemoryRouter([
    { path: '/', element: <EditorPage isDirty={isDirty} /> },
    { path: '/other', element: <h1>다른 화면</h1> },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}

describe('이탈 확인', () => {
  test('고친 내용을 실수로 잃지 않도록 값이 바뀐 동안 링크를 누르면 이동을 막고 창을 열게 한다', async () => {
    // Given
    const user = userEvent.setup();
    const router = renderEditor({ isDirty: true });

    // When
    await user.click(screen.getByRole('link', { name: '마일스톤 관리' }));

    // Then
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('status')).toHaveTextContent('막힘');
  });

  test('남기를 고르면 막은 이동을 취소하고 창을 닫게 한다', async () => {
    // Given
    const user = userEvent.setup();
    const router = renderEditor({ isDirty: true });
    await user.click(screen.getByRole('link', { name: '마일스톤 관리' }));

    // When
    await user.click(screen.getByRole('button', { name: '남기' }));

    // Then
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  test('떠나기를 고르면 막았던 화면으로 보낸다', async () => {
    // Given
    const user = userEvent.setup();
    const router = renderEditor({ isDirty: true });
    await user.click(screen.getByRole('link', { name: '마일스톤 관리' }));

    // When
    await user.click(screen.getByRole('button', { name: '떠나기' }));

    // Then
    expect(router.state.location.pathname).toBe('/other');
  });

  test('고친 것이 없으면 확인 없이 바로 이동한다', async () => {
    // Given
    const user = userEvent.setup();
    const router = renderEditor({ isDirty: false });

    // When
    await user.click(screen.getByRole('link', { name: '마일스톤 관리' }));

    // Then
    expect(router.state.location.pathname).toBe('/other');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('저장한 내용을 버린다고 묻지 않도록 allowNextNavigation 뒤의 이동은 확인 없이 간다', async () => {
    // Given
    const user = userEvent.setup();
    const router = renderEditor({ isDirty: true });

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(router.state.location.pathname).toBe('/other');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('새로고침과 탭 닫기도 막도록 값이 바뀐 동안에는 브라우저 이탈 확인을 요청한다', () => {
    // Given
    renderEditor({ isDirty: true });
    const event = new Event('beforeunload', { cancelable: true });

    // When
    act(() => {
      window.dispatchEvent(event);
    });

    // Then
    expect(event.defaultPrevented).toBe(true);
  });

  test('고친 것이 없으면 새로고침을 막지 않는다', () => {
    // Given
    renderEditor({ isDirty: false });
    const event = new Event('beforeunload', { cancelable: true });

    // When
    act(() => {
      window.dispatchEvent(event);
    });

    // Then
    expect(event.defaultPrevented).toBe(false);
  });
});
