import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { serveApp } from '@/app/test-data';
import { serveToday } from '@/pages/today/test-data';
import { renderApp } from '@/test/render';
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

// 화면이 다 그려져 프로젝트 목록까지 받았는지 사이드바로 확인함
async function findSidebarProject() {
  return screen.findByRole('link', { name: '독서 기록' });
}

describe('C로 새 이슈', () => {
  test('어느 화면에서나 바로 만들도록 C를 누르면 새 이슈 창이 열리고 누른 글자는 제목에 들어가지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/week' });
    await findSidebarProject();

    // When
    await user.keyboard('c');

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    expect(within(dialog).getByRole('textbox', { name: '제목' })).toHaveValue('');
    expect(within(dialog).getByRole('combobox', { name: '프로젝트' })).toHaveTextContent(
      '독서 기록',
    );
  });

  test('길게 눌러도 제목에 글자가 쌓이지 않도록 창을 연 C를 떼기 전까지 되풀이되는 입력을 막는다', async () => {
    // Given
    serveApp();
    renderApp({ route: '/week' });
    await findSidebarProject();
    fireEvent.keyDown(document.body, { key: 'c', code: 'KeyC' });
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    const title = within(dialog).getByRole('textbox', { name: '제목' });

    // When
    const isRepeatAllowed = fireEvent.keyDown(title, { key: 'c', code: 'KeyC', repeat: true });
    fireEvent.keyUp(title, { key: 'c', code: 'KeyC' });
    const isTypingAllowed = fireEvent.keyDown(title, { key: 'c', code: 'KeyC' });

    // Then
    expect(isRepeatAllowed).toBe(false);
    expect(isTypingAllowed).toBe(true);
  });

  test('한글을 치던 중에도 듣도록 한글 입력 상태의 C 자리 키로도 새 이슈 창이 열린다', async () => {
    // Given
    serveApp();
    renderApp({ route: '/week' });
    await findSidebarProject();

    // When
    fireEvent.keyDown(document.body, { key: 'ㅊ', code: 'KeyC' });

    // Then
    expect(await screen.findByRole('dialog', { name: '새 이슈' })).toBeInTheDocument();
  });

  test('보던 프로젝트에 바로 만들도록 프로젝트 보드에서 C를 누르면 그 프로젝트가 골라져 있다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/projects/2' });
    await findSidebarProject();

    // When
    await user.keyboard('c');

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    expect(within(dialog).getByRole('combobox', { name: '프로젝트' })).toHaveTextContent('가계부');
  });

  test('보던 마일스톤에 바로 넣도록 마일스톤 상세에서 C를 누르면 그 프로젝트와 마일스톤이 골라져 있다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp({ milestones: [buildMilestone({ id: 7, title: '가계부 버그 수정', projectId: 2 })] });
    renderApp({ route: '/milestones/7' });
    await screen.findByRole('heading', { name: '이슈' });

    // When
    await user.keyboard('c');

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    expect(within(dialog).getByRole('combobox', { name: '프로젝트' })).toHaveTextContent('가계부');
    expect(await within(dialog).findByRole('combobox', { name: '마일스톤' })).toHaveTextContent(
      '가계부 버그 수정',
    );
  });

  test('프로젝트를 다시 고르지 않도록 이슈를 만든 뒤 다른 화면에서 C를 누르면 방금 만든 프로젝트가 골라져 있다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    server.use(
      http.post('/api/issues', () =>
        HttpResponse.json(buildIssue({ id: 31, title: '지출 내보내기', projectId: 2 })),
      ),
    );
    renderApp({ route: '/week' });
    await findSidebarProject();
    await user.keyboard('c');
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await user.click(within(dialog).getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));
    await user.type(within(dialog).getByRole('textbox', { name: '제목' }), '지출 내보내기');
    await user.click(within(dialog).getByRole('button', { name: '만들기' }));
    await screen.findByText('#31 이슈를 만들었습니다.');

    // When
    await user.keyboard('c');

    // Then
    const nextDialog = await screen.findByRole('dialog', { name: '새 이슈' });
    expect(within(nextDialog).getByRole('combobox', { name: '프로젝트' })).toHaveTextContent(
      '가계부',
    );
  });

  test('치던 글에 끼어들지 않도록 입력칸에 쓰는 중에는 C를 눌러도 창이 열리지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });

    // When
    await user.type(memo, 'c');

    // Then
    expect(memo).toHaveValue('c');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('고르던 값을 잃지 않도록 드롭다운에 포커스가 있으면 C를 눌러도 창이 열리지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp();
    renderApp({ route: '/milestones' });
    const projectSelect = await screen.findByRole('combobox', { name: '프로젝트' });
    act(() => {
      projectSelect.focus();
    });

    // When
    await user.keyboard('c');

    // Then
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('창이 겹치지 않도록 이슈 창이 열려 있으면 C를 눌러도 새 창이 뜨지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp({
      issues: [
        buildIssue({
          id: 22,
          title: '책 상세 칸 더하기',
          status: 'DONE',
          closedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        }),
      ],
    });
    renderApp({ route: '/week' });
    await user.click(await screen.findByRole('button', { name: '책 상세 칸 더하기' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: '상태' });

    // When
    fireEvent.keyDown(dialog, { key: 'c', code: 'KeyC' });

    // Then
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('dialog', { name: '새 이슈' })).not.toBeInTheDocument();
  });

  test('복사 같은 브라우저 단축키를 가로채지 않도록 ⌘, Ctrl, Alt와 함께 누른 C는 무시한다', async () => {
    // Given
    serveApp();
    renderApp({ route: '/week' });
    await findSidebarProject();

    // When
    fireEvent.keyDown(document.body, { key: 'c', code: 'KeyC', metaKey: true });
    fireEvent.keyDown(document.body, { key: 'c', code: 'KeyC', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'ç', code: 'KeyC', altKey: true });

    // Then
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('넣을 프로젝트가 없으면 만들 수 없으므로 프로젝트가 하나도 없으면 C를 눌러도 창이 열리지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveApp({ projects: [] });
    renderApp({ route: '/week' });
    await screen.findByRole('region', { name: '닫은 이슈' });

    // When
    await user.keyboard('c');

    // Then
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
