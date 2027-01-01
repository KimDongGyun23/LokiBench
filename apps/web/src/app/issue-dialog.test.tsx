import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { serveApp } from '@/app/test-data';
import { servePeriodReview } from '@/pages/period-review/test-data';
import { serveToday } from '@/pages/today/test-data';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';
import { buildIssue, buildMilestone } from '@/test/test-data';

describe('앱에 하나 있는 이슈 창', () => {
  test('다른 화면에서 연 창이 따라오지 않도록 이슈 창을 연 채 앞 화면으로 돌아가면 창이 닫혀 있다', async () => {
    // Given
    const user = userEvent.setup();
    const issues = [buildIssue({ id: 22, title: '책 상세 칸 더하기', due: '2020-01-01' })];
    servePeriodReview({ issues });
    serveToday({ issues });
    const { router } = renderApp({ route: '/week' });
    await screen.findByRole('region', { name: '닫은 이슈' });
    await act(() => router.navigate('/today'));
    await user.click(await screen.findByRole('button', { name: '책 상세 칸 더하기' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // When
    await act(() => router.navigate(-1));

    // Then
    expect(await screen.findByRole('region', { name: '닫은 이슈' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('닫힌 창이 되살아나지 않도록 창을 연 화면을 떠났다가 다시 돌아와도 창이 닫혀 있다', async () => {
    // Given
    const user = userEvent.setup();
    const issues = [buildIssue({ id: 22, title: '책 상세 칸 더하기', due: '2020-01-01' })];
    servePeriodReview({ issues });
    serveToday({ issues });
    const { router } = renderApp({ route: '/week' });
    await screen.findByRole('region', { name: '닫은 이슈' });
    await act(() => router.navigate('/today'));
    await user.click(await screen.findByRole('button', { name: '책 상세 칸 더하기' }));
    await screen.findByRole('dialog');
    await act(() => router.navigate(-1));
    await screen.findByRole('region', { name: '닫은 이슈' });

    // When
    await act(() => router.navigate(1));

    // Then
    expect(await screen.findByRole('button', { name: '책 상세 칸 더하기' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('저장한 창이 다시 열리지 않도록 새 이슈를 만든 Enter를 누르고 있는 동안은 되풀이되는 입력을 막는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp({ milestones: [buildMilestone({ id: 1, title: '책 상세 개편' })] });
    server.use(
      http.post('/api/issues', () =>
        HttpResponse.json(buildIssue({ id: 31, title: '책 상세 칸 더하기' }), { status: 201 }),
      ),
    );
    renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 상세 개편' });
    const addButton = within(lane).getByRole('button', { name: '이슈' });
    await user.click(addButton);
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await user.type(within(dialog).getByRole('textbox', { name: '제목' }), '책 상세 칸 더하기');

    // When: 창이 닫혀 포커스가 버튼으로 돌아온 뒤에도 Enter를 떼지 않음
    await user.keyboard('{Enter>}');
    await waitFor(() => expect(addButton).toHaveFocus());
    const isHeldEnterAllowed = fireEvent.keyDown(addButton, { key: 'Enter', repeat: true });
    await user.keyboard('{/Enter}');

    // Then
    expect(isHeldEnterAllowed).toBe(false);
  });

  test('저장한 창이 다시 열리지 않도록 이슈를 고친 Enter를 누르고 있는 동안은 되풀이되는 입력을 막는다', async () => {
    // Given
    const user = userEvent.setup();
    const issue = buildIssue({ id: 22, title: '책 상세 칸 더하기', due: '2020-01-01' });
    serveToday({ issues: [issue] });
    server.use(
      http.patch('/api/issues/22', () => HttpResponse.json({ ...issue, title: '책 상세 정리' })),
    );
    renderApp({ route: '/today' });
    await user.click(await screen.findByRole('button', { name: '책 상세 칸 더하기' }));
    const title = await screen.findByRole('textbox', { name: '제목' });
    await user.clear(title);
    await user.type(title, '책 상세 정리');

    // When: 창이 닫혀 포커스가 이슈 줄로 돌아온 뒤에도 Enter를 떼지 않음
    await user.keyboard('{Enter>}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const isHeldEnterAllowed = fireEvent.keyDown(document.body, { key: 'Enter', repeat: true });
    await user.keyboard('{/Enter}');

    // Then
    expect(isHeldEnterAllowed).toBe(false);
  });
});
