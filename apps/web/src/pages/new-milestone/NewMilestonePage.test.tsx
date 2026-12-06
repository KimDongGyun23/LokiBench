import type { Milestone, Project } from '@lokibench/shared/contracts';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T00:00:00.000Z' },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T00:00:00.000Z' },
];

// 만들기 성공 때 서버가 돌려줄 마일스톤
const CREATED: Milestone = {
  id: 42,
  projectId: 2,
  title: '12월 버그 수정',
  startDate: null,
  due: null,
  background: '',
  solution: '',
  expectedEffect: '',
  memo: '',
  createdAt: '2026-10-24T00:00:00.000Z',
  closedAt: null,
};

/**
 * 만들기 요청을 받아 정한 응답을 돌려주고, 받은 요청 본문을 모은다.
 */
function serveCreate(
  response: () => Response | Promise<Response> = () => HttpResponse.json(CREATED, { status: 201 }),
) {
  const requests: unknown[] = [];
  server.use(
    http.post('/api/milestones', async ({ request }) => {
      requests.push(await request.json());
      return response();
    }),
  );
  return requests;
}

beforeEach(() => {
  // Given: 오늘은 2026-10-24, 서버에 프로젝트가 2개 있음
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 24, 9));
  server.use(http.get('/api/projects', () => HttpResponse.json(PROJECTS)));
});

afterEach(() => {
  vi.useRealTimers();
  // sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
  act(() => {
    toast.dismiss();
  });
});

describe('마일스톤 생성 화면 처음', () => {
  test('바로 제목을 쓸 수 있도록 처음 커서는 제목 칸에 둔다', async () => {
    // When
    renderApp({ route: '/milestones/new?project=2' });

    // Then
    expect(await screen.findByRole('textbox', { name: '제목' })).toHaveFocus();
    expect(screen.getByRole('combobox', { name: '프로젝트' })).toHaveTextContent('가계부');
    expect(screen.getByText('10/24 (오늘)')).toBeInTheDocument();
  });

  test('어느 프로젝트에 만들지 비지 않도록 주소에 프로젝트가 없으면 첫 프로젝트를 고른다', async () => {
    // When
    const { router } = renderApp({ route: '/milestones/new' });

    // Then
    expect(await screen.findByRole('combobox', { name: '프로젝트' })).toHaveTextContent(
      '독서 기록',
    );
    expect(router.state.location.search).toBe('?project=1');
  });

  test('마일스톤을 둘 곳이 없으므로 프로젝트가 없으면 프로젝트 관리로 안내한다', async () => {
    // Given
    server.use(http.get('/api/projects', () => HttpResponse.json([])));

    // When
    renderApp({ route: '/milestones/new' });

    // Then
    expect(await screen.findByText('프로젝트가 없습니다')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '프로젝트 관리로 이동' })).toBeInTheDocument();
  });

  test('다시 시도할 수 있도록 프로젝트를 받지 못하면 안내와 [다시 시도]를 보인다', async () => {
    // Given: 서버가 응답하지 않음
    server.use(http.get('/api/projects', () => HttpResponse.error()));

    // When
    renderApp({ route: '/milestones/new?project=2' });

    // Then
    const main = screen.getByRole('main');
    expect(await within(main).findByText('프로젝트를 불러오지 못했습니다')).toBeInTheDocument();
    expect(within(main).getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

describe('마일스톤 생성 검사', () => {
  test('빈 마일스톤이 생기지 않도록 제목이 비면 ⌘↵에도 요청 없이 제목 칸 아래에 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    await screen.findByRole('textbox', { name: '제목' });

    // When
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    expect(await screen.findByText('제목을 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveAccessibleDescription(
      '제목을 입력해 주세요.',
    );
    expect(requests).toHaveLength(0);
  });

  test('윈도우에서도 같은 단축키를 쓸 수 있도록 Ctrl+Enter도 ⌘↵처럼 검사하고 만든다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    await screen.findByRole('textbox', { name: '제목' });

    // When
    await user.keyboard('{Control>}{Enter}{/Control}');

    // Then
    expect(await screen.findByText('제목을 입력해 주세요.')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  test('한글을 고르는 중 누른 Enter로 만들지 않도록 조합 중 ⌘↵는 무시한다', async () => {
    // Given
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    const title = await screen.findByRole('textbox', { name: '제목' });

    // When
    fireEvent.keyDown(title, { key: 'Enter', metaKey: true, isComposing: true });
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Then: 검사도 돌지 않아 빈 제목 오류가 없음
    expect(screen.queryByText('제목을 입력해 주세요.')).not.toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  test('한 줄 칸에서 바로 만들 수 있도록 제목 칸에서 Enter만 눌러도 만든다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');

    // When
    await user.keyboard('{Enter}');

    // Then
    expect(
      await screen.findByText('"12월 버그 수정" 마일스톤을 만들었습니다.'),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  test('한글을 고르는 중 누른 Enter로 만들지 않도록 제목 칸의 조합 중 Enter는 무시한다', async () => {
    // Given
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    const title = await screen.findByRole('textbox', { name: '제목' });

    // When
    fireEvent.keyDown(title, { key: 'Enter', isComposing: true });
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Then: 검사도 돌지 않아 빈 제목 오류가 없음
    expect(screen.queryByText('제목을 입력해 주세요.')).not.toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  test('기간이 거꾸로 저장되지 않도록 시작이 마감보다 늦으면 시작 칸 아래에 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveCreate();
    renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');
    await user.click(screen.getByRole('button', { name: /^시작/ }));
    await user.click(screen.getByRole('button', { name: '2026년 10월 30일' }));
    await user.click(screen.getByRole('button', { name: /^마감/ }));
    await user.click(screen.getByRole('button', { name: '2026년 10월 26일' }));

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    expect(await screen.findByText('시작은 마감보다 늦을 수 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^시작/ })).toHaveAccessibleDescription(
      '시작은 마감보다 늦을 수 없습니다.',
    );
    expect(requests).toHaveLength(0);
  });

  test('이름을 고쳐 다시 만들 수 있도록 같은 이름이 있으면 제목 칸 아래에 프로젝트 이름과 함께 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveCreate(() =>
      HttpResponse.json({ code: 'MILESTONE_TITLE_TAKEN', message: 'title taken' }, { status: 409 }),
    );
    renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '10월 버그 수정');

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    expect(
      await screen.findByText('가계부에 같은 이름의 마일스톤이 이미 있습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('10월 버그 수정');
  });

  test('다시 시도할 수 있도록 서버가 실패하면 쓴 내용을 두고 토스트로 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveCreate(() => HttpResponse.json({ code: 'INTERNAL', message: 'x' }, { status: 500 }));
    renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    expect(
      await screen.findByText('마일스톤을 만들지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('12월 버그 수정');
  });
});

describe('마일스톤 만들기', () => {
  test('만든 마일스톤에 이슈를 더할 수 있도록 만들면 상세로 가고, 뒤로 가기가 생성 화면으로 돌아오지 않게 기록을 바꿔치기한다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveCreate();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '  12월 버그 수정 ');
    await user.type(screen.getByRole('textbox', { name: '배경' }), '- 쌓인 버그');

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    expect(
      await screen.findByText('"12월 버그 수정" 마일스톤을 만들었습니다.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/milestones/42');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(requests).toEqual([
      {
        projectId: 2,
        title: '12월 버그 수정',
        startDate: null,
        due: null,
        background: '- 쌓인 버그',
        solution: '',
        expectedEffect: '',
        memo: '',
      },
    ]);
  });

  test('같은 마일스톤이 두 번 생기지 않도록 만드는 중에는 [만들기]를 막는다', async () => {
    // Given
    const user = userEvent.setup();
    const gate = createResponseGate();
    const requests = serveCreate(async () => {
      await gate.wait();
      return HttpResponse.json(CREATED, { status: 201 });
    });
    renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    await waitFor(() => expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled());
    expect(requests).toHaveLength(1);
    gate.release();
  });
});

describe('마일스톤 생성 화면 떠나기', () => {
  test('쓴 내용을 잃지 않도록 글을 쓴 채 사이드바로 가면 확인 창을 띄우고, ESC면 그대로 남는다', async () => {
    // Given
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '해결방안' }), '- 묶어서 처리');

    // When
    await user.click(screen.getByRole('link', { name: '대시보드' }));

    // Then
    expect(
      await screen.findByRole('alertdialog', { name: '저장하지 않은 내용이 있습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '계속 쓰기' })).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/milestones/new');
    expect(screen.getByRole('textbox', { name: '해결방안' })).toHaveValue('- 묶어서 처리');
  });

  test('버릴 내용이 없으므로 프로젝트만 바꿨으면 확인 없이 떠난다', async () => {
    // Given
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await user.click(await screen.findByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '독서 기록' }));

    // When
    await user.click(screen.getByRole('link', { name: '대시보드' }));

    // Then
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('글을 쓴 채 프로젝트를 바꿔도 쓴 내용이 그대로 남는다', async () => {
    // Given
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '독서 기록' }));

    // Then
    await waitFor(() => expect(router.state.location.search).toBe('?project=1'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('12월 버그 수정');
  });

  test('[취소]는 쓴 내용을 버리려고 누른 것이라 확인 없이 고른 프로젝트의 마일스톤 관리로 간다', async () => {
    // Given
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '12월 버그 수정');

    // When
    await user.click(screen.getByRole('button', { name: '취소' }));

    // Then
    await waitFor(() => expect(router.state.location.pathname).toBe('/milestones'));
    expect(router.state.location.search).toBe('?project=2');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('상단 바 "마일스톤 관리"는 고른 프로젝트의 마일스톤 관리로 간다', async () => {
    // Given
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/milestones/new?project=2' });
    await screen.findByRole('textbox', { name: '제목' });

    // When
    const heading = screen.getByRole('heading', { level: 1 });
    await user.click(within(heading).getByRole('link', { name: '마일스톤 관리' }));

    // Then
    await waitFor(() => expect(router.state.location.pathname).toBe('/milestones'));
    expect(router.state.location.search).toBe('?project=2');
  });
});
