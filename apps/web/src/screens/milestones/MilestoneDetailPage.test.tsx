import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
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
