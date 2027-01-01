import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { servePeriodReview } from '@/pages/period-review/test-data';
import { serveToday } from '@/pages/today/test-data';
import { renderApp } from '@/test/render';
import { buildIssue } from '@/test/test-data';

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
});
