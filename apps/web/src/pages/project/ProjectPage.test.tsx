import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { buildIssue, buildMilestone, serveBoard } from '@/pages/project/test-data';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

beforeEach(() => {
  // Given: 오늘은 로컬 2026-12-06
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 6, 9));
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('보드 레인', () => {
  test('급한 계획부터 보도록 레인을 마감 빠른 순으로 놓고 마일스톤 없는 이슈는 미지정 레인에 모은다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    await screen.findByRole('region', { name: '책 고르기' });
    const lanes = within(screen.getByRole('main')).getAllByRole('region');
    expect(lanes.map((lane) => lane.getAttribute('aria-label'))).toEqual([
      '책 고르기',
      '서평 쓰기',
      '미지정',
    ]);
  });

  test('계획의 마감과 진행을 한눈에 보도록 레인 머리에 제목, 마감 D-n, 완료 / 전체를 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    const header = within(lane).getByRole('button', { name: /책 고르기/ });
    expect(header).toHaveTextContent('D-4');
    expect(header).not.toHaveTextContent('(~12/10)');
    expect(header).toHaveTextContent('1 / 2');
  });

  test('남은 날을 세지 않아도 되도록 카드에 번호와 마감 D-n을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const card = await screen.findByRole('button', { name: /소설 세 권 고르기/ });
    expect(card).toHaveTextContent('#1');
    expect(card).toHaveTextContent('D-2');
  });

  test('표와 같은 표기로 보이도록 닫힌 카드는 남은 날 대신 닫은 날을 보인다', async () => {
    // Given: 마감이 지난 채 닫은 이슈
    serveBoard({
      issues: [
        buildIssue({
          id: 2,
          title: '도서관 예약',
          milestoneId: 7,
          status: 'DONE',
          due: '2026-11-01',
          closedAt: '2026-11-03T03:00:00.000Z',
        }),
      ],
    });

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const card = await screen.findByRole('button', { name: /도서관 예약/ });
    expect(card).toHaveTextContent('11/3');
    expect(card).not.toHaveTextContent('D+');
  });

  test('표와 같은 방식으로 마감일을 볼 수 있도록 카드의 D-n에 마우스를 올리면 마감 날짜가 보인다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });
    const card = await screen.findByRole('button', { name: /소설 세 권 고르기/ });

    // When
    await user.hover(within(card).getByText('D-2'));

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('12/8');
  });

  test('카드가 어느 상태인지 알도록 카드를 상태별 열에 나눠 놓는다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '미지정' });
    const column = within(lane).getByRole('group', { name: 'In progress' });
    expect(within(column).getByRole('button', { name: /읽을 책 목록 정리/ })).toBeInTheDocument();
  });

  test('빈 레인도 일을 더할 자리임을 알도록 이슈가 없는 레인은 To do 열에 이슈 없음을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '서평 쓰기' });
    expect(within(lane).getByRole('group', { name: 'To do' })).toHaveTextContent('이슈 없음');
  });
});

describe('레인 접기', () => {
  test('보던 레인만 남기도록 머리를 누르면 열을 접고, 다시 열어도 접힌 채 보인다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    const { unmount } = renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(within(lane).getByRole('button', { name: /책 고르기/ }));

    // Then
    expect(within(lane).getByRole('button', { name: /책 고르기/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(lane).queryByRole('group', { name: 'To do' })).toBeNull();

    unmount();
    renderApp({ route: '/projects/1' });
    const reopenedLane = await screen.findByRole('region', { name: '책 고르기' });
    expect(within(reopenedLane).queryByRole('group', { name: 'To do' })).toBeNull();
    expect(
      within(screen.getByRole('region', { name: '서평 쓰기' })).getByRole('group', {
        name: 'To do',
      }),
    ).toBeInTheDocument();
  });

  test('그 계획에 일을 바로 더하도록 [+ 이슈]는 레인을 접지 않고 그 마일스톤이 골라진 새 이슈 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(within(lane).getByRole('button', { name: '이슈' }));

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await waitFor(() => {
      expect(within(dialog).getByRole('combobox', { name: '마일스톤' })).toHaveTextContent(
        '책 고르기',
      );
    });
    // 창이 열리면 뒤 화면은 화면 읽기에서 빠지므로 숨은 요소까지 찾음
    expect(within(lane).getByRole('button', { name: /책 고르기/, hidden: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  test('보드 위에서 다른 화면이 레인을 골라도 보이도록 그려진 보드에도 펼침 요청을 반영하고 기억한다', async () => {
    // Given: 책 고르기 레인을 접은 채 보드를 엶
    serveBoard();
    localStorage.setItem('lokibench.board.collapsed.1', JSON.stringify(['m7']));
    const { router } = renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    expect(within(lane).queryByRole('group', { name: 'To do' })).toBeNull();

    // When
    await act(() => router.navigate('/projects/1', { state: { expandLane: 'm7' } }));

    // Then
    expect(await within(lane).findByRole('group', { name: 'To do' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('lokibench.board.collapsed.1') ?? '[]')).toEqual([]);
  });
});

describe('카드 열기', () => {
  test('보드에서 바로 고치도록 카드를 누르면 그 이슈의 수정 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });

    // When
    await user.click(await screen.findByRole('button', { name: /소설 세 권 고르기/ }));

    // Then
    expect(await screen.findByRole('dialog', { name: '독서 기록 #1' })).toBeInTheDocument();
  });

  test('키보드로 끌 수 없음을 오해하지 않도록 카드 설명은 마우스로 끌고 Enter로 수정 창을 연다고 알린다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('button', { name: /소설 세 권 고르기/ }),
    ).toHaveAccessibleDescription(
      '마우스로 끌어 다른 열이나 레인으로 옮깁니다. Enter를 누르면 이슈 수정 창이 열립니다.',
    );
  });
});

describe('보드가 비었거나 받지 못했을 때', () => {
  test('무엇부터 할지 알도록 마일스톤도 미지정 이슈도 없으면 마일스톤 관리로 가는 길을 보인다', async () => {
    // Given
    serveBoard({ milestones: [], issues: [] });

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '열린 마일스톤이 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '마일스톤 관리로 이동' })).toHaveAttribute(
      'href',
      '/milestones?project=1',
    );
  });

  test('마일스톤이 있는데 없다고 오해하지 않도록 마일스톤을 모두 닫았으면 열린 마일스톤이 없다고 알린다', async () => {
    // Given
    serveBoard({
      milestones: [
        buildMilestone({ id: 7, title: '책 고르기', closedAt: '2026-12-01T03:00:00.000Z' }),
      ],
      issues: [],
    });

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '열린 마일스톤이 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('아직 마일스톤이 없습니다')).not.toBeInTheDocument();
  });

  test('멈춘 것으로 오해하지 않도록 목록을 받지 못하면 알리고 다시 시도하면 보드를 그린다', async () => {
    // Given
    serveBoard();
    server.use(http.get('/api/issues', () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });

    // When
    expect(
      await screen.findByRole('heading', { name: '보드를 불러오지 못했습니다' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await screen.findByRole('region', { name: '책 고르기' })).toBeInTheDocument();
  });

  test('보던 보드를 잃지 않도록 다시 받기가 실패해도 받은 카드를 그대로 둔다', async () => {
    // Given
    serveBoard();
    const { queryClient } = renderApp({ route: '/projects/1' });
    expect(await screen.findByRole('region', { name: '책 고르기' })).toBeInTheDocument();
    server.use(http.get('/api/issues', () => HttpResponse.error()));

    // When
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['issues'] });
      // 조회 캐시는 바뀐 상태를 다음 틱에 묶어 알리므로 화면이 다시 그려질 때까지 한 틱 기다림
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Then
    expect(screen.getByRole('region', { name: '책 고르기' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: '보드를 불러오지 못했습니다' }),
    ).not.toBeInTheDocument();
  });

  test('멈춘 것으로 오해하지 않도록 프로젝트 목록을 받지 못하면 [다시 시도]를 두고 누르면 보드를 그린다', async () => {
    // Given
    serveBoard();
    server.use(http.get('/api/projects', () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });
    const main = screen.getByRole('main');
    expect(
      await within(main).findByRole('heading', { name: '프로젝트를 불러오지 못했습니다' }),
    ).toBeInTheDocument();

    // When
    await user.click(within(main).getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await screen.findByRole('region', { name: '책 고르기' })).toBeInTheDocument();
  });
});

describe('보기 탭', () => {
  test('지금 어느 보기인지 알도록 프로젝트 주소에서는 보드 탭을 지금 탭으로 표시하고 보드를 그린다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    expect(screen.getByRole('link', { name: '보드' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '테이블' })).not.toHaveAttribute('aria-current');
    expect(within(lane).getByRole('group', { name: 'To do' })).toBeInTheDocument();
  });

  test('새로고침해도 같은 보기가 남도록 테이블 탭을 누르면 테이블 주소로 가서 레인마다 표를 그린다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/projects/1' });
    await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(screen.getByRole('link', { name: '테이블' }));

    // Then
    expect(router.state.location.pathname).toBe('/projects/1/table');
    expect(await screen.findByRole('table', { name: '책 고르기' })).toBeInTheDocument();
  });

  test('새로고침해도 테이블이 남도록 테이블 주소로 바로 열면 테이블 탭을 지금 탭으로 표시한다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    expect(await screen.findByRole('table', { name: '책 고르기' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '테이블' })).toHaveAttribute('aria-current', 'page');
  });
});
