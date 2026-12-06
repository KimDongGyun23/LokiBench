import {
  createIssueRequestSchema,
  type Issue,
  type Milestone,
  type Project,
  updateIssueRequestSchema,
  updateMilestoneRequestSchema,
} from '@lokibench/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { renderApp } from '@/test/render';
import { server } from '@/test/server';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T03:00:00.000Z' },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T03:00:00.000Z' },
];

/**
 * 테스트용 마일스톤을 만든다.
 *
 * - 정하지 않은 칸은 빈 값이고 프로젝트는 독서 기록이다
 */
function buildMilestone(fields: Partial<Milestone> = {}): Milestone {
  return {
    id: 7,
    projectId: 1,
    title: '책 상세 개편',
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 테스트용 이슈를 만든다.
 *
 * - 정하지 않은 칸은 마일스톤 7에 든 할 일 상태의 빈 값이다
 */
function buildIssue(fields: Partial<Issue> & Pick<Issue, 'id' | 'number'>): Issue {
  return {
    projectId: 1,
    title: `이슈 ${fields.number}`,
    due: null,
    milestoneId: 7,
    status: 'TODO',
    statusChangedAt: '2026-11-01T03:00:00.000Z',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

// 상세 화면 하나를 그리는 데 서버가 줄 값
interface ServeDetailParams {
  milestone?: Milestone;
  issues?: Issue[];
}

/**
 * 서버가 줄 마일스톤 하나와 그 프로젝트의 이슈를 정한다.
 *
 * - 다른 id의 마일스톤은 없는 마일스톤으로 답한다
 */
function serveDetail({ milestone = buildMilestone(), issues = [] }: ServeDetailParams = {}) {
  server.use(
    http.get('/api/milestones/:id', ({ params }) => {
      if (params.id !== String(milestone.id)) {
        return HttpResponse.json(
          { code: 'MILESTONE_NOT_FOUND', message: 'not found' },
          { status: 404 },
        );
      }
      return HttpResponse.json(milestone);
    }),
    http.get('/api/milestones', () => HttpResponse.json([milestone])),
    http.get('/api/issues', () => HttpResponse.json(issues)),
  );
}

/**
 * 오른쪽 칸의 이슈 상자를 찾는다.
 */
function getIssueBox() {
  return screen.getByRole('region', { name: '이슈' });
}

beforeEach(() => {
  // Given: 오늘은 2026-11-28, 서버에 프로젝트가 2개 있음
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 9));
  server.use(http.get('/api/projects', () => HttpResponse.json(PROJECTS)));
});

afterEach(() => {
  vi.useRealTimers();
  // sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
  act(() => {
    toast.dismiss();
  });
});

describe('마일스톤 상세 보기', () => {
  test('어느 마일스톤인지 알도록 상단 바에 이름을 보이고, 앞부분은 그 프로젝트의 마일스톤 관리로 간다', async () => {
    // Given
    serveDetail();

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    const heading = await screen.findByRole('heading', { name: /책 상세 개편/ });
    expect(within(heading).getByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones?project=1',
    );
  });

  test('돌아가도 같은 프로젝트를 보도록 사이드바 마일스톤 관리 링크에 이 마일스톤의 프로젝트를 싣는다', async () => {
    // Given
    serveDetail({ milestone: buildMilestone({ projectId: 2 }) });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    const sidebar = await screen.findByRole('navigation');
    await waitFor(() =>
      expect(within(sidebar).getByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
        'href',
        '/milestones?project=2',
      ),
    );
  });

  test('무엇부터 적을지 알도록 네 칸이 모두 비면 개요 대신 점선 안내 상자 하나만 보인다', async () => {
    // Given
    serveDetail();

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByText('아직 내용이 없습니다')).toBeInTheDocument();
    expect(screen.queryByText('개요')).not.toBeInTheDocument();
    expect(screen.queryByText('메모')).not.toBeInTheDocument();
  });

  test('빈 칸이 실수로 지워진 것이 아님을 알도록 개요의 빈 칸은 비어 있음으로 보이고, 메모가 비면 메모 영역이 없다', async () => {
    // Given
    serveDetail({ milestone: buildMilestone({ background: '- 11월 버그 모음' }) });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByText('11월 버그 모음')).toBeInTheDocument();
    expect(screen.getByText('개요')).toBeInTheDocument();
    expect(screen.getAllByText('비어 있음')).toHaveLength(2);
    expect(screen.queryByText('메모')).not.toBeInTheDocument();
  });

  test('메모는 서식이 적용되어 보이되 체크리스트는 바뀌지 않고 링크는 새 탭으로 열린다', async () => {
    // Given
    serveDetail({
      milestone: buildMilestone({
        memo: '- [ ] 할 일\n\n[참고](https://example.com)\n\n<b>x</b>\n\n![표지](https://example.com/a.png)',
      }),
    });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByText('메모')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByRole('link', { name: '참고' })).toHaveAttribute('target', '_blank');
    expect(screen.getByText('<b>x</b>')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('언제 만들고 언제까지인지 보이도록 오른쪽 칸에 프로젝트와 생성, 시작, 마감을 보이고 없으면 없음으로 보인다', async () => {
    // Given
    serveDetail({ milestone: buildMilestone({ due: '2026-12-03' }) });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    const dates = await screen.findByRole('region', { name: '날짜' });
    expect(within(screen.getByRole('main')).getByText('독서 기록')).toBeInTheDocument();
    expect(within(dates).getByText('11/1')).toBeInTheDocument();
    expect(within(dates).getByText('없음')).toBeInTheDocument();
    expect(within(dates).getByText('12/3')).toBeInTheDocument();
    expect(within(dates).queryByText('닫음')).not.toBeInTheDocument();
  });

  test('남은 일이 먼저 보이도록 이슈 상자는 할 일부터 끝난 것 순서로 두고, 진행에 완료 수와 전체 수를 보인다', async () => {
    // Given
    serveDetail({
      issues: [
        buildIssue({ id: 1, number: 18, status: 'DONE', closedAt: '2026-11-20T03:00:00.000Z' }),
        buildIssue({ id: 2, number: 22, status: 'IN_PROGRESS' }),
        buildIssue({ id: 3, number: 12 }),
        buildIssue({ id: 4, number: 30, milestoneId: null }),
      ],
    });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    await waitFor(() => expect(within(getIssueBox()).getByText('1 / 3')).toBeInTheDocument());
    const numbers = within(getIssueBox())
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(numbers).toEqual(['#12이슈 12', '#22이슈 22', '#18이슈 18']);
  });

  test('이슈가 없다는 것을 알도록 든 이슈가 없으면 이슈 없음으로 보인다', async () => {
    // Given
    serveDetail();

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    await waitFor(() => expect(within(getIssueBox()).getByText('0 / 0')).toBeInTheDocument());
    expect(within(getIssueBox()).getByText('이슈 없음')).toBeInTheDocument();
  });

  test('열린 마일스톤은 닫기와 삭제를 둔다', async () => {
    // Given
    serveDetail();

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '삭제' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '재오픈' })).not.toBeInTheDocument();
  });

  test('닫힌 것임을 바로 알도록 닫힌 마일스톤은 닫은 날을 배너와 날짜 상자에 보이고 재오픈을 둔다', async () => {
    // Given
    serveDetail({ milestone: buildMilestone({ closedAt: '2026-11-20T03:00:00.000Z' }) });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByText('닫힌 마일스톤입니다 (11/20 닫음)')).toBeInTheDocument();
    const dates = screen.getByRole('region', { name: '날짜' });
    expect(within(dates).getByText('닫음')).toBeInTheDocument();
    expect(within(dates).getByText('11/20')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '재오픈' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '닫기' })).not.toBeInTheDocument();
  });
});

describe('마일스톤 상세 동작', () => {
  test('닫은 것이 바로 보이도록 닫기에 성공하면 닫힌 마일스톤 배너가 나타난다', async () => {
    // Given
    const user = userEvent.setup();
    let milestone = buildMilestone();
    server.use(
      http.get('/api/milestones/:id', () => HttpResponse.json(milestone)),
      http.get('/api/issues', () => HttpResponse.json([])),
      http.post('/api/milestones/:id/close', () => {
        milestone = { ...milestone, closedAt: '2026-11-28T03:00:00.000Z' };
        return HttpResponse.json(milestone);
      }),
    );
    renderApp({ route: '/milestones/7' });

    // When
    await user.click(await screen.findByRole('button', { name: '닫기' }));

    // Then
    expect(await screen.findByText('닫힌 마일스톤입니다 (11/28 닫음)')).toBeInTheDocument();
    expect(screen.getByText('"책 상세 개편" 마일스톤을 닫았습니다.')).toBeInTheDocument();
  });

  test('지운 마일스톤에 머물 수 없으므로 삭제에 성공하면 그 프로젝트의 마일스톤 관리로 가서 삭제를 알린다', async () => {
    // Given
    const user = userEvent.setup();
    let isDeleted = false;
    server.use(
      http.get('/api/milestones/:id', () =>
        isDeleted
          ? HttpResponse.json(
              { code: 'MILESTONE_NOT_FOUND', message: 'not found' },
              { status: 404 },
            )
          : HttpResponse.json(buildMilestone()),
      ),
      http.get('/api/milestones', () => HttpResponse.json(isDeleted ? [] : [buildMilestone()])),
      http.get('/api/issues', () => HttpResponse.json([])),
      http.delete('/api/milestones/:id', () => {
        isDeleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp({ route: '/milestones/7' });

    // When
    await user.click(await screen.findByRole('button', { name: '삭제' }));

    // Then
    expect(await screen.findByText('"책 상세 개편" 마일스톤을 삭제했습니다.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/milestones');
    expect(router.state.location.search).toBe('?project=1');
    expect(screen.queryByText(/마일스톤을 찾을 수 없습니다/)).not.toBeInTheDocument();
  });

  test('지운 마일스톤이 다시 보였다가 찾을 수 없다고 알리지 않도록 삭제 뒤 뒤로 가도 지운 마일스톤으로 돌아가지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    server.use(
      http.get('/api/milestones/:id', () => HttpResponse.json(buildMilestone())),
      http.get('/api/milestones', () => HttpResponse.json([])),
      http.get('/api/issues', () => HttpResponse.json([])),
      http.delete('/api/milestones/:id', () => new HttpResponse(null, { status: 204 })),
    );
    const { router } = renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '삭제' }));
    await screen.findByText('"책 상세 개편" 마일스톤을 삭제했습니다.');

    // When
    await act(() => router.navigate(-1));

    // Then
    expect(router.state.location.pathname).toBe('/milestones');
    expect(
      screen.queryByRole('heading', { level: 1, name: /책 상세 개편/ }),
    ).not.toBeInTheDocument();
  });
});

describe('없는 마일스톤', () => {
  test('볼 것이 없으므로 없는 id면 기록을 남기지 않고 마일스톤 관리로 보내고 빨간 토스트로 알린다', async () => {
    // Given
    serveDetail();

    // When
    const { router } = renderApp({ route: '/milestones/99' });

    // Then
    expect(
      await screen.findByText('마일스톤을 찾을 수 없습니다. 마일스톤 관리로 이동합니다.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/milestones');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  test('같은 숫자로 읽히는 다른 표기도 없는 마일스톤으로 본다', async () => {
    // Given
    serveDetail();

    // When
    const { router } = renderApp({ route: '/milestones/07' });

    // Then
    expect(
      await screen.findByText('마일스톤을 찾을 수 없습니다. 마일스톤 관리로 이동합니다.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/milestones');
  });
});

/**
 * 고칠 수 있는 마일스톤 하나를 서버에 둔다.
 *
 * - 저장 요청을 받으면 서버의 마일스톤을 바꾸고, 받은 본문을 모은다
 */
function serveEditable(
  milestone: Milestone = buildMilestone({ background: '- 11월 버그 모음' }),
  response?: () => Response,
) {
  let current = milestone;
  const requests: unknown[] = [];
  server.use(
    http.get('/api/milestones/:id', () => HttpResponse.json(current)),
    http.get('/api/milestones', () => HttpResponse.json([current])),
    http.get('/api/issues', () => HttpResponse.json([])),
    http.put('/api/milestones/:id', async ({ request }) => {
      const body = await request.json();
      requests.push(body);
      if (response) return response();
      current = { ...current, ...updateMilestoneRequestSchema.parse(body) };
      return HttpResponse.json(current);
    }),
  );
  return requests;
}

describe('마일스톤 상세 수정', () => {
  test('바로 이어 쓸 수 있도록 수정을 누르면 지금 값이 든 입력칸으로 바뀌고 커서는 제목 끝에 둔다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable();
    renderApp({ route: '/milestones/7' });

    // When
    await user.click(await screen.findByRole('button', { name: '수정' }));

    // Then
    const title = screen.getByRole('textbox', { name: '제목' });
    expect(title).toHaveValue('책 상세 개편');
    expect(title).toHaveFocus();
    expect(title).toHaveProperty('selectionStart', '책 상세 개편'.length);
    expect(screen.getByRole('textbox', { name: '배경' })).toHaveValue('- 11월 버그 모음');
    expect(screen.getByRole('button', { name: '저장' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
  });

  test('보낼 것이 없으므로 바꾼 것 없이 저장하면 요청 없이 보기로 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(await screen.findByRole('button', { name: '수정' })).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  test('고친 내용이 바로 보이도록 저장하면 칸 전부를 보내고 보기로 돌아가 저장했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '해결방안' }), '- 묶어서 처리');

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(await screen.findByText('"책 상세 개편" 마일스톤을 저장했습니다.')).toBeInTheDocument();
    expect(screen.getByText('묶어서 처리')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '해결방안' })).not.toBeInTheDocument();
    expect(requests).toEqual([
      {
        title: '책 상세 개편',
        startDate: null,
        due: null,
        background: '- 11월 버그 모음',
        solution: '- 묶어서 처리',
        expectedEffect: '',
        memo: '',
      },
    ]);
  });

  test('폼 어디서나 저장할 수 있도록 편집 중 ⌘↵를 누르면 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '메모' }), '회고');

    // When
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    expect(await screen.findByText('"책 상세 개편" 마일스톤을 저장했습니다.')).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  test('만들기 화면과 같게 날짜 달력을 연 채 ⌘↵를 눌러도 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.click(screen.getByRole('button', { name: /^마감/ }));
    expect(await screen.findByRole('dialog', { name: '마감' })).toBeInTheDocument();

    // When
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    expect(await screen.findByText('"책 상세 개편" 마일스톤을 저장했습니다.')).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  test('직접 누른 취소라 묻지 않고 고친 내용을 버리고 보기로 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    const requests = serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '해결방안' }), '- 묶어서 처리');

    // When
    await user.click(screen.getByRole('button', { name: '취소' }));

    // Then
    expect(await screen.findByRole('button', { name: '수정' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByText('묶어서 처리')).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  test('긴 글을 실수로 잃지 않도록 편집 중 ESC는 아무것도 하지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '해결방안' }), '- 묶어서 처리');

    // When
    await user.keyboard('{Escape}');

    // Then
    expect(screen.getByRole('textbox', { name: '해결방안' })).toHaveValue('- 묶어서 처리');
    expect(screen.getByRole('button', { name: '저장' })).toBeInTheDocument();
  });

  test('고친 내용을 잃지 않도록 바꾼 채 상단 바의 마일스톤 관리로 가면 확인 창을 띄운다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable();
    const { router } = renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '해결방안' }), '- 묶어서 처리');

    // When
    const heading = screen.getByRole('heading', { name: /책 상세 개편/ });
    await user.click(within(heading).getByRole('link', { name: '마일스톤 관리' }));

    // Then
    expect(
      await screen.findByRole('alertdialog', { name: '저장하지 않은 내용이 있습니다' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/milestones/7');
  });

  test('같은 프로젝트에 같은 이름을 둘 수 없으므로 서버가 거부하면 편집을 유지하고 제목 칸 아래에 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable(buildMilestone(), () =>
      HttpResponse.json({ code: 'MILESTONE_TITLE_TAKEN', message: 'title taken' }, { status: 409 }),
    );
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.clear(screen.getByRole('textbox', { name: '제목' }));
    await user.type(screen.getByRole('textbox', { name: '제목' }), '11월 버그 수정');

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(
      await screen.findByText('독서 기록에 같은 이름의 마일스톤이 이미 있습니다.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('11월 버그 수정');
  });

  test('다시 시도할 수 있도록 저장 요청이 실패하면 편집을 유지하고 저장하지 못했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable(buildMilestone(), () => new HttpResponse(null, { status: 500 }));
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '메모' }), '회고');

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(
      await screen.findByText('마일스톤을 저장하지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('회고');
  });

  test('다른 마일스톤에 이전 값이 저장되지 않도록 편집 중 주소의 마일스톤이 바뀌면 새 마일스톤을 보기로 연다', async () => {
    // Given
    const user = userEvent.setup();
    const milestones = [buildMilestone(), buildMilestone({ id: 8, title: '서재 정리' })];
    server.use(
      http.get('/api/milestones/:id', ({ params }) =>
        HttpResponse.json(milestones.find(({ id }) => String(id) === params.id)),
      ),
      http.get('/api/milestones', () => HttpResponse.json(milestones)),
      http.get('/api/issues', () => HttpResponse.json([])),
    );
    const { router } = renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));

    // When
    await act(() => router.navigate('/milestones/8'));

    // Then
    expect(await screen.findByRole('heading', { level: 1, name: /서재 정리/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '수정' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '제목' })).not.toBeInTheDocument();
  });

  test('끝난 뒤에도 회고를 적도록 닫힌 마일스톤도 수정할 수 있고, 편집 중에도 닫은 날을 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveEditable(buildMilestone({ closedAt: '2026-11-20T03:00:00.000Z' }));
    renderApp({ route: '/milestones/7' });

    // When
    await user.click(await screen.findByRole('button', { name: '수정' }));

    // Then
    expect(screen.getByRole('textbox', { name: '제목' })).toBeInTheDocument();
    expect(screen.getByText('닫음')).toBeInTheDocument();
    expect(screen.getByText('11/20')).toBeInTheDocument();
  });
});

/**
 * 이슈 폼으로 이슈를 만들고 고칠 수 있는 마일스톤 하나를 서버에 둔다.
 *
 * - 만든 이슈는 41번이고, 만들거나 고치면 이슈 목록 응답도 바뀐다
 * - 마일스톤 저장 요청은 바꾸지 않고 받은 본문만 모은다
 */
function serveIssueBox({ milestone = buildMilestone(), issues = [] }: ServeDetailParams = {}) {
  let currentIssues = issues;
  const milestoneRequests: unknown[] = [];
  const findIssue = (id: string | readonly string[] | undefined) =>
    currentIssues.find((issue) => String(issue.id) === id);

  server.use(
    http.get('/api/milestones/:id', () => HttpResponse.json(milestone)),
    http.get('/api/milestones', () => HttpResponse.json([milestone])),
    http.get('/api/issues', () => HttpResponse.json(currentIssues)),
    http.get('/api/issues/:id', ({ params }) => HttpResponse.json(findIssue(params.id))),
    http.post('/api/issues', async ({ request }) => {
      const body = createIssueRequestSchema.parse(await request.json());
      const created = buildIssue({ id: 41, number: 41, ...body });
      currentIssues = [...currentIssues, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('/api/issues/:id', async ({ params, request }) => {
      const body = updateIssueRequestSchema.parse(await request.json());
      currentIssues = currentIssues.map((issue) =>
        String(issue.id) === params.id ? { ...issue, ...body } : issue,
      );
      return HttpResponse.json(findIssue(params.id));
    }),
    http.put('/api/milestones/:id', async ({ request }) => {
      milestoneRequests.push(await request.json());
      return HttpResponse.json(milestone);
    }),
  );
  return { milestoneRequests };
}

describe('마일스톤 상세의 이슈 상자', () => {
  test('이 마일스톤의 일을 바로 더하도록 [+ 이슈]는 프로젝트와 이 마일스톤이 골라진 새 이슈 폼을 열고, 만든 이슈는 상자와 진행에 바로 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssueBox({ issues: [buildIssue({ id: 18, number: 18, status: 'DONE' })] });
    renderApp({ route: '/milestones/7' });
    await user.click(
      await within(await screen.findByRole('region', { name: '이슈' })).findByRole('button', {
        name: '+ 이슈',
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: '마일스톤' })).toHaveTextContent(
        '책 상세 개편',
      ),
    );

    // When
    await user.type(within(dialog).getByRole('textbox', { name: '제목' }), '표지 비율 통일');
    await user.click(within(dialog).getByRole('button', { name: '만들기' }));

    // Then
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '새 이슈' })).not.toBeInTheDocument(),
    );
    expect(await within(getIssueBox()).findByText('표지 비율 통일')).toBeInTheDocument();
    expect(within(getIssueBox()).getByText('1 / 2')).toBeInTheDocument();
  });

  test('이슈를 바로 고치도록 이슈를 누르면 수정 폼이 열리고, 마일스톤을 빼서 저장하면 상자에서 빠진다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssueBox({ issues: [buildIssue({ id: 18, number: 18 })] });
    renderApp({ route: '/milestones/7' });
    await user.click(
      await within(await screen.findByRole('region', { name: '이슈' })).findByRole('button', {
        name: /#18/,
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: '독서 기록 #18' });
    await user.click(await within(dialog).findByRole('combobox', { name: '마일스톤' }));
    await user.click(await screen.findByRole('option', { name: '미지정' }));

    // When
    await user.click(within(dialog).getByRole('button', { name: '저장' }));

    // Then
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '독서 기록 #18' })).not.toBeInTheDocument(),
    );
    expect(await within(getIssueBox()).findByText('이슈 없음')).toBeInTheDocument();
  });

  test('닫힌 마일스톤에는 일을 더하지 않으므로 [+ 이슈]가 없다', async () => {
    // Given
    serveIssueBox({ milestone: buildMilestone({ closedAt: '2026-11-20T03:00:00.000Z' }) });

    // When
    renderApp({ route: '/milestones/7' });

    // Then
    expect(await screen.findByRole('button', { name: '재오픈' })).toBeInTheDocument();
    expect(within(getIssueBox()).queryByRole('button', { name: '+ 이슈' })).not.toBeInTheDocument();
  });

  test('고치던 글을 잃지 않도록 편집 중 이슈 폼을 열었다 닫아도 고친 값이 그대로다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssueBox();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '메모' }), '회고');
    await user.click(within(getIssueBox()).getByRole('button', { name: '+ 이슈' }));

    // When
    await user.click(
      within(await screen.findByRole('dialog', { name: '새 이슈' })).getByRole('button', {
        name: '취소',
      }),
    );

    // Then
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '새 이슈' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('회고');
  });

  test('키보드로 이어서 저장하도록 이슈 폼을 닫으면 포커스가 연 버튼으로 돌아가 ⌘↵로 마일스톤을 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    const { milestoneRequests } = serveIssueBox();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '메모' }), '회고');
    await user.click(within(getIssueBox()).getByRole('button', { name: '+ 이슈' }));
    await screen.findByRole('dialog', { name: '새 이슈' });

    // When
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(within(getIssueBox()).getByRole('button', { name: '+ 이슈' })).toHaveFocus(),
    );
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    await waitFor(() => expect(milestoneRequests).toHaveLength(1));
  });

  test('눌린 폼만 저장하도록 편집 중 이슈 폼에서 ⌘↵를 누르면 이슈만 만들고 마일스톤은 저장하지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    const { milestoneRequests } = serveIssueBox();
    renderApp({ route: '/milestones/7' });
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.type(screen.getByRole('textbox', { name: '메모' }), '회고');
    await user.click(within(getIssueBox()).getByRole('button', { name: '+ 이슈' }));
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await user.type(within(dialog).getByRole('textbox', { name: '제목' }), '표지 비율 통일');

    // When
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    expect(await screen.findByText('#41 이슈를 만들었습니다.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('회고');
    expect(milestoneRequests).toEqual([]);
  });
});
