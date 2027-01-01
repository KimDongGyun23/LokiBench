import { updateIssueRequestSchema } from '@lokibench/shared/contracts';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { serveApp } from '@/app/test-data';
import { serveToday } from '@/pages/today/test-data';
import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';
import { buildIssue, buildMilestone } from '@/test/test-data';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  // sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
  act(() => {
    toast.dismiss();
  });
});

const MILESTONES = [
  buildMilestone({ id: 1, title: '책 상세 개편' }),
  buildMilestone({
    id: 3,
    title: '블로그 검색',
    projectId: 3,
    closedAt: '2026-10-24T03:00:00.000Z',
  }),
];

const ISSUES = [
  buildIssue({ id: 11, title: '책 상세 칸 더하기', milestoneId: 1, status: 'IN_PROGRESS' }),
  buildIssue({ id: 13, title: 'Sitemap 고치기', projectId: 3, status: 'DONE' }),
];

const OPEN_KEY = '{Meta>}k{/Meta}';

// 주간 화면을 열고 팔레트를 엶 (주간은 이슈, 마일스톤, 프로젝트 목록만 받음)
async function openPalette(route = '/week') {
  const user = userEvent.setup();
  serveApp({ issues: ISSUES, milestones: MILESTONES });
  const app = renderApp({ route });
  await screen.findByRole('link', { name: '독서 기록' });
  await user.keyboard(OPEN_KEY);
  const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
  const search = within(palette).getByRole('combobox', { name: '검색' });
  return { user, palette, search, ...app };
}

describe('팔레트 여닫기', () => {
  test('바로 찾기 시작하도록 ⌘K를 누르면 팔레트가 열리고 검색칸에 포커스가 간다', async () => {
    // When
    const { palette, search } = await openPalette();

    // Then
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute('placeholder', '이슈, 마일스톤 검색, 동작, 이동...');
    expect(within(palette).getByRole('option', { name: /새 이슈 만들기/ })).toBeInTheDocument();
    expect(
      within(palette)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      '새 이슈 만들기C',
      '독서 기록',
      '가계부',
      '블로그',
      '대시보드',
      '오늘',
      '주간',
      '월간',
      '마일스톤 관리',
      '프로젝트 관리',
    ]);
    expect(within(palette).getByRole('group', { name: '동작' })).toBeInTheDocument();
    expect(within(palette).getByRole('group', { name: '이동' })).toBeInTheDocument();
  });

  test('같은 키로 접도록 팔레트가 열려 있을 때 ⌘K를 다시 누르면 닫힌다', async () => {
    // Given
    const { user } = await openPalette();

    // When
    await user.keyboard(OPEN_KEY);

    // Then
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('깜빡이지 않도록 ⌘K를 누르고 있어 되풀이되는 입력으로는 팔레트가 닫히지 않는다', async () => {
    // Given
    const { search } = await openPalette();

    // When
    const isRepeatAllowed = fireEvent.keyDown(search, {
      key: 'k',
      code: 'KeyK',
      metaKey: true,
      repeat: true,
    });

    // Then
    expect(screen.getByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
    // 막지 않으면 브라우저가 같은 키에 걸어 둔 동작이 일어남
    expect(isRepeatAllowed).toBe(false);
  });

  test('지난 검색이 남지 않도록 ESC로 닫았다가 다시 열면 검색어가 비어 있다', async () => {
    // Given
    const { user, search } = await openPalette();
    await user.type(search, '관리');
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // When
    await user.keyboard(OPEN_KEY);

    // Then
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    expect(within(palette).getByRole('combobox', { name: '검색' })).toHaveValue('');
    expect(within(palette).getAllByRole('option')).toHaveLength(10);
  });

  test('윈도우에서도 열리도록 Ctrl+K로도 팔레트가 열린다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/week' });
    await screen.findByRole('link', { name: '독서 기록' });

    // When
    await user.keyboard('{Control>}k{/Control}');

    // Then
    expect(await screen.findByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
  });

  test('글을 쓰다가도 옮겨 가도록 입력칸에 쓰는 중에도 ⌘K로 팔레트가 열린다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    await user.click(await screen.findByRole('textbox', { name: '메모' }));

    // When
    await user.keyboard(OPEN_KEY);

    // Then
    expect(await screen.findByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
  });

  test('쓰던 글을 이어 쓰도록 팔레트를 ESC로 닫으면 열기 전에 있던 입력칸으로 포커스가 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.click(memo);
    await user.keyboard(OPEN_KEY);
    await screen.findByRole('dialog', { name: '커맨드 팔레트' });

    // When
    await user.keyboard('{Escape}');

    // Then
    await waitFor(() => {
      expect(memo).toHaveFocus();
    });
  });

  test('바로 제목을 쓰도록 팔레트에서 새 이슈 만들기를 고르면 포커스가 앞 자리로 돌아가지 않고 제목 칸에 있다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    await user.click(await screen.findByRole('textbox', { name: '메모' }));
    await user.keyboard(OPEN_KEY);
    await screen.findByRole('dialog', { name: '커맨드 팔레트' });

    // When
    await user.keyboard('{Enter}');

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    // 팔레트가 닫히며 포커스를 돌리는 일은 다음 틱에 일어나므로 그 뒤까지 봄
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(within(dialog).getByRole('textbox', { name: '제목' })).toHaveFocus();
  });

  test('쓰던 글을 이어 쓰도록 팔레트에서 연 새 이슈 창을 닫으면 팔레트를 열기 전에 있던 입력칸으로 포커스가 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.click(memo);
    await user.keyboard(OPEN_KEY);
    await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: '새 이슈' });

    // When
    await user.keyboard('{Escape}');

    // Then
    await waitFor(() => {
      expect(memo).toHaveFocus();
    });
  });

  test('보던 자리를 잃지 않도록 이슈 창에서 이어 연 팔레트를 닫으면 이슈 창을 열기 전에 있던 곳으로 포커스가 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/week' });
    const link = await screen.findByRole('link', { name: '독서 기록' });
    act(() => {
      link.focus();
    });
    await user.keyboard('c');
    await screen.findByRole('dialog', { name: '새 이슈' });
    await user.keyboard(OPEN_KEY);
    await screen.findByRole('dialog', { name: '커맨드 팔레트' });

    // When
    await user.keyboard('{Escape}');

    // Then
    await waitFor(() => {
      expect(link).toHaveFocus();
    });
  });

  test('창이 겹치지 않도록 이슈 창이 열린 채 ⌘K를 누르면 이슈 창이 닫히고 팔레트가 열린다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/week' });
    await screen.findByRole('link', { name: '독서 기록' });
    await user.keyboard('c');
    await screen.findByRole('dialog', { name: '새 이슈' });

    // When
    await user.keyboard(OPEN_KEY);

    // Then
    expect(await screen.findByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
    // 팔레트 뒤에 가려진 채 남아 있지 않은지 보도록 팔레트를 닫고 확인함
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test.each([
    ['드롭다운', '/milestones', { role: 'combobox', name: '프로젝트' }, 'listbox'],
    ['달력', '/milestones/new?project=1', { role: 'button', name: /^마감/ }, 'dialog'],
  ])(
    '창이 겹치지 않도록 %s을 펼친 채 ⌘K를 누르면 팔레트가 열리지 않는다',
    async (_label, route, trigger, openedRole) => {
      // Given
      const user = userEvent.setup();
      serveApp();
      renderApp({ route });
      await user.click(await screen.findByRole(trigger.role, { name: trigger.name }));
      const opened = await screen.findByRole(openedRole);

      // When
      await user.keyboard(OPEN_KEY);

      // Then
      expect(screen.queryByRole('dialog', { name: '커맨드 팔레트' })).not.toBeInTheDocument();
      expect(opened).toBeInTheDocument();

      // 접고 나면 다시 들음
      await user.keyboard('{Escape}');
      await user.keyboard(OPEN_KEY);
      expect(await screen.findByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
    },
  );

  test('창이 겹치지 않도록 팔레트가 열려 있으면 C는 검색어로만 들어간다', async () => {
    // Given
    const { user, search } = await openPalette();

    // When
    await user.keyboard('c');

    // Then
    expect(search).toHaveValue('c');
    expect(screen.queryByRole('dialog', { name: '새 이슈' })).not.toBeInTheDocument();
  });
});

describe('팔레트에서 고르기', () => {
  test('키보드만으로 옮겨 가도록 이름을 치고 Enter를 누르면 그 화면으로 가고 팔레트가 닫힌다', async () => {
    // Given
    const { user, search, router } = await openPalette();

    // When
    await user.type(search, '프로젝트 관');
    await user.keyboard('{Enter}');

    // Then
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects-admin');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('목록 끝에서 길을 잃지 않도록 화살표는 끝에서 멈추고 고른 줄을 Enter로 실행한다', async () => {
    // Given
    const { user, search, palette, router } = await openPalette();
    await user.type(search, '관리');
    expect(within(palette).getByRole('option', { name: '마일스톤 관리' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // When
    await user.keyboard('{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}');

    // Then
    const selected = within(palette).getByRole('option', { name: '프로젝트 관리' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(search).toHaveAttribute('aria-activedescendant', selected.id);
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects-admin');
    });
  });

  test('새로 거른 결과의 첫 줄부터 고르도록 검색어를 바꾸면 선택이 첫 줄로 돌아간다', async () => {
    // Given
    const { user, search, palette } = await openPalette();
    await user.keyboard('{ArrowDown}{ArrowDown}');

    // When
    await user.type(search, '관리');

    // Then
    expect(within(palette).getByRole('option', { name: '마일스톤 관리' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('마우스로도 고르도록 마우스를 올린 줄이 선택되고 누르면 실행된다', async () => {
    // Given
    const { user, palette, router } = await openPalette();
    const option = within(palette).getByRole('option', { name: '프로젝트 관리' });

    // When
    await user.hover(option);

    // Then
    expect(option).toHaveAttribute('aria-selected', 'true');
    await user.click(option);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects-admin');
    });
  });

  test('글자를 고르다 엉뚱한 줄이 실행되지 않도록 한글을 고르는 중 누른 Enter는 무시한다', async () => {
    // Given
    const { search, router } = await openPalette();

    // When
    fireEvent.keyDown(search, { key: 'Enter', code: 'Enter', isComposing: true });

    // Then
    expect(screen.getByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/week');
  });

  test('사파리에서도 엉뚱한 줄이 실행되지 않도록 조합을 끝내는 Enter(keyCode 229)는 무시한다', async () => {
    // Given
    const { search, router } = await openPalette();

    // When
    fireEvent.keyDown(search, { key: 'Enter', code: 'Enter', keyCode: 229 });

    // Then
    expect(screen.getByRole('dialog', { name: '커맨드 팔레트' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/week');
  });

  test('한 번 눌러 두 줄을 건너뛰지 않도록 한글을 고르는 중 누른 화살표는 무시한다', async () => {
    // Given
    const { search, palette } = await openPalette();

    // When
    fireEvent.keyDown(search, { key: 'ArrowDown', code: 'ArrowDown', isComposing: true });

    // Then
    expect(within(palette).getByRole('option', { name: /새 이슈 만들기/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('고른 줄이 다른 줄로 바뀌지 않도록 목록이 늦게 와서 결과가 늘어도 고른 줄을 그대로 둔다', async () => {
    // Given
    const user = userEvent.setup();
    const gate = createResponseGate();
    serveApp();
    server.use(
      http.get('/api/issues', async () => {
        await gate.wait();
        return HttpResponse.json([buildIssue({ id: 21, title: '관리 화면 다듬기' })]);
      }),
    );
    renderApp({ route: '/projects-admin' });
    await screen.findByRole('link', { name: '독서 기록' });
    await user.keyboard(OPEN_KEY);
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    await user.type(within(palette).getByRole('combobox', { name: '검색' }), '관리');
    await user.keyboard('{ArrowDown}');
    expect(within(palette).getByRole('option', { name: '프로젝트 관리' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // When
    gate.release();
    await within(palette).findByRole('option', { name: /관리 화면 다듬기/ });

    // Then
    expect(within(palette).getByRole('option', { name: '프로젝트 관리' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('뒤 화면이 가려진 채 남지 않도록 팔레트를 연 채 앞 화면으로 돌아가면 팔레트가 닫힌다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    const { router } = renderApp({ route: '/week' });
    await screen.findByRole('link', { name: '독서 기록' });
    await act(() => router.navigate('/month'));
    await user.keyboard(OPEN_KEY);
    await screen.findByRole('dialog', { name: '커맨드 팔레트' });

    // When
    await act(() => router.navigate(-1));

    // Then
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('찾는 것이 없음을 알 수 있도록 맞는 줄이 없으면 결과 없음을 보인다', async () => {
    // Given
    const { user, search, palette } = await openPalette();

    // When
    await user.type(search, '없는 낱말');

    // Then
    expect(within(palette).getByText('결과 없음')).toBeInTheDocument();
    expect(within(palette).queryByRole('option')).not.toBeInTheDocument();
  });

  test('어디서나 새 이슈를 만들도록 새 이슈 만들기를 고르면 새 이슈 창이 열린다', async () => {
    // Given
    const { user } = await openPalette();

    // When
    await user.keyboard('{Enter}');

    // Then
    expect(await screen.findByRole('dialog', { name: '새 이슈' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '커맨드 팔레트' })).not.toBeInTheDocument();
  });

  test('쓰기도 전에 오류가 보이지 않도록 새 이슈 만들기를 고른 Enter를 누르고 있어도 제목 오류가 없다', async () => {
    // Given
    const { user } = await openPalette();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    const title = within(dialog).getByRole('textbox', { name: '제목' });

    // When
    fireEvent.keyDown(title, { key: 'Enter', code: 'Enter', repeat: true });
    // 제목 검사는 비동기라 끝날 때까지 기다림
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    // Then
    expect(title).toBeValid();
  });

  test('뒤 화면의 버튼이 눌리지 않도록 줄을 고른 Enter를 누르고 있는 동안은 되풀이되는 입력을 막는다', async () => {
    // Given
    const { user } = await openPalette();
    await user.keyboard('{Escape}');
    const copyButton = screen.getByRole('button', { name: '마크다운 복사' });
    copyButton.focus();
    await user.keyboard(OPEN_KEY);
    await user.type(await screen.findByRole('combobox', { name: '검색' }), '주간');

    // When: 포커스가 버튼으로 돌아온 뒤에도 Enter를 떼지 않음
    await user.keyboard('{Enter>}');
    await waitFor(() => expect(copyButton).toHaveFocus());
    const repeatedEnter = { key: 'Enter', code: 'Enter', repeat: true };
    const isHeldEnterAllowed = fireEvent.keyDown(copyButton, repeatedEnter);
    await user.keyboard('{/Enter}');
    const isNextEnterAllowed = fireEvent.keyDown(copyButton, repeatedEnter);

    // Then: 키를 뗀 뒤에는 다시 평소처럼 들음
    expect(isHeldEnterAllowed).toBe(false);
    expect(isNextEnterAllowed).toBe(true);
  });
});

describe('이슈와 마일스톤', () => {
  test('번호로 바로 열도록 이슈를 찾아 고르면 그 이슈의 수정 창이 열린다', async () => {
    // Given
    const { user, search, palette } = await openPalette();
    await user.type(search, '#11');
    const option = await within(palette).findByRole('option', { name: /책 상세 칸 더하기/ });
    expect(option).toHaveTextContent('#11');
    expect(option).toHaveTextContent('In progress');

    // When
    await user.keyboard('{Enter}');

    // Then
    const dialog = await screen.findByRole('dialog', { name: /이슈/ });
    expect(await within(dialog).findByDisplayValue('책 상세 칸 더하기')).toBeInTheDocument();
  });

  test('찾은 자리에서 바로 옮기도록 상태 바꾸기를 고르면 그 상태로 저장하고 알린다', async () => {
    // Given
    let savedRequest: unknown;
    const { user, search, palette } = await openPalette();
    server.use(
      http.patch('/api/issues/11', async ({ request }) => {
        savedRequest = await request.json();
        return HttpResponse.json({ ...ISSUES[0], status: 'DONE' });
      }),
    );
    await user.type(search, '11');

    // When
    await user.click(await within(palette).findByRole('option', { name: '#11 상태 → Done' }));

    // Then
    expect(await screen.findByText('#11 이슈를 Done 상태로 옮겼습니다.')).toBeInTheDocument();
    expect(updateIssueRequestSchema.parse(savedRequest)).toEqual({ status: 'DONE' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('바뀐 것을 바로 보도록 보드를 보던 중 팔레트로 상태를 바꾸면 카드가 새 상태의 열로 옮겨진다', async () => {
    // Given
    const user = userEvent.setup();
    let issue = buildIssue({ id: 11, title: '책 상세 칸 더하기', status: 'IN_PROGRESS' });
    serveApp();
    server.use(
      http.get('/api/issues', () => HttpResponse.json([issue])),
      http.patch('/api/issues/11', () => {
        issue = { ...issue, status: 'IN_REVIEW' };
        return HttpResponse.json(issue);
      }),
    );
    renderApp({ route: '/projects/1' });
    const inProgress = await screen.findByRole('group', { name: 'In progress' });
    expect(within(inProgress).getByText('책 상세 칸 더하기')).toBeInTheDocument();
    await user.keyboard(OPEN_KEY);
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    await user.type(within(palette).getByRole('combobox', { name: '검색' }), '11');

    // When
    await user.click(await within(palette).findByRole('option', { name: '#11 상태 → In review' }));

    // Then
    const inReview = await screen.findByRole('group', { name: 'In review' });
    expect(await within(inReview).findByText('책 상세 칸 더하기')).toBeInTheDocument();
    expect(within(inProgress).queryByText('책 상세 칸 더하기')).not.toBeInTheDocument();
  });

  test('바뀌지 않은 것을 알 수 있도록 상태 바꾸기가 거부되면 까닭을 알린다', async () => {
    // Given
    const { user, search, palette } = await openPalette();
    server.use(http.patch('/api/issues/11', () => HttpResponse.error()));
    await user.type(search, '11');

    // When
    await user.click(await within(palette).findByRole('option', { name: '#11 상태 → Done' }));

    // Then
    expect(
      await screen.findByText('이슈를 저장하지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
  });

  test('닫힌 이슈는 수정 창에서 다시 열도록 닫힌 이슈에는 상태 바꾸기가 없다', async () => {
    // Given
    const { user, search, palette } = await openPalette();

    // When
    await user.type(search, 'sitemap');

    // Then
    expect(await within(palette).findByRole('option', { name: /Sitemap 고치기/ })).toBeVisible();
    expect(within(palette).getAllByRole('option')).toHaveLength(1);
  });

  test('묶음의 일을 바로 보도록 열린 마일스톤을 고르면 그 프로젝트 보드에서 접혀 있던 레인이 펼쳐진다', async () => {
    // Given
    localStorage.setItem('lokibench.board.collapsed.1', JSON.stringify(['m1']));
    const { user, search, palette, router } = await openPalette();
    await user.type(search, '책 상세 개편');
    const option = await within(palette).findByRole('option', { name: /책 상세 개편/ });
    expect(option).toHaveTextContent('열린 1');

    // When
    await user.click(option);

    // Then
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects/1');
    });
    expect(
      await screen.findByRole('button', { name: /책 상세 개편/, expanded: true }),
    ).toBeVisible();
  });

  test('보드에 없는 닫힌 묶음도 찾아가도록 닫힌 마일스톤을 고르면 그 프로젝트를 고른 마일스톤 관리로 간다', async () => {
    // Given
    const { user, search, palette, router } = await openPalette();
    await user.type(search, '블로그 검색');
    const option = await within(palette).findByRole('option', { name: /블로그 검색/ });
    expect(option).toHaveTextContent('닫힘');

    // When
    await user.click(option);

    // Then
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/milestones');
    });
    expect(router.state.location.search).toBe('?project=3');
  });
});

describe('목록을 받지 못했을 때와 쓰던 글이 있을 때', () => {
  test('찾지 못해도 옮겨 갈 수는 있도록 이슈 목록을 받지 못해도 동작과 화면 이동은 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    server.use(
      http.get('/api/issues', () => HttpResponse.error()),
      http.get('/api/milestones', () => HttpResponse.error()),
    );
    renderApp({ route: '/projects-admin' });
    await screen.findByRole('link', { name: '독서 기록' });

    // When
    await user.keyboard(OPEN_KEY);

    // Then
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    expect(within(palette).getAllByRole('option')).toHaveLength(10);
  });

  test('남은 일이 없다고 오해하지 않도록 이슈 목록을 받지 못했으면 마일스톤 줄에 열린 수를 보이지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp({ milestones: MILESTONES });
    server.use(http.get('/api/issues', () => HttpResponse.error()));
    renderApp({ route: '/projects-admin' });
    await screen.findByRole('link', { name: '독서 기록' });
    await user.keyboard(OPEN_KEY);
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });

    // When
    await user.type(within(palette).getByRole('combobox', { name: '검색' }), '책 상세 개편');

    // Then
    const option = await within(palette).findByRole('option', { name: /책 상세 개편/ });
    expect(option).not.toHaveTextContent('열린');
  });

  test('쓴 글을 묻지 않고 버리지 않도록 마일스톤을 쓰던 중 팔레트로 이동을 고르면 이탈 확인을 거친다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    const { router } = renderApp({ route: '/milestones/new?project=1' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '서평 쓰기');
    await user.keyboard(OPEN_KEY);
    const palette = await screen.findByRole('dialog', { name: '커맨드 팔레트' });
    await user.type(within(palette).getByRole('combobox', { name: '검색' }), '프로젝트 관리');

    // When
    await user.keyboard('{Enter}');

    // Then
    const confirm = await screen.findByRole('alertdialog');
    expect(screen.queryByRole('dialog', { name: '커맨드 팔레트' })).not.toBeInTheDocument();
    await user.keyboard(OPEN_KEY);
    expect(screen.queryByRole('dialog', { name: '커맨드 팔레트' })).not.toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: '계속 쓰기' }));
    expect(router.state.location.pathname).toBe('/milestones/new');
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('서평 쓰기');
  });
});
