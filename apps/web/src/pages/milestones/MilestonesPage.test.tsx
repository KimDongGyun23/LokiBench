import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T00:00:00.000Z' },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T00:00:00.000Z' },
  { id: 3, name: '블로그', color: 'rose', createdAt: '2026-10-03T00:00:00.000Z' },
];

/**
 * 테스트용 마일스톤을 만든다.
 *
 * - 정하지 않은 칸은 빈 값이다
 */
function buildMilestone(fields: Partial<Milestone> & Pick<Milestone, 'id' | 'title'>): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-11-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 테스트용 이슈를 만든다.
 *
 * - 정하지 않은 칸은 할 일 상태의 빈 값이다
 */
function buildIssue(fields: Partial<Issue> & Pick<Issue, 'id' | 'number'>): Issue {
  return {
    projectId: 1,
    title: `이슈 ${fields.number}`,
    due: null,
    milestoneId: null,
    status: 'TODO',
    statusChangedAt: '2026-11-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

// 서버가 정한 순서 (열린 것 다음 닫힌 것)
const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '책 상세 개편', startDate: '2025-12-20', due: '2026-12-03' }),
  buildMilestone({ id: 8, title: '11월 버그 수정' }),
  buildMilestone({ id: 9, title: '저자 검색 고도화', closedAt: '2026-11-20T00:00:00.000Z' }),
];

/**
 * 서버가 줄 마일스톤과 이슈를 정한다.
 *
 * - 프로젝트 1만 마일스톤이 있다
 */
function serveMilestones({
  milestones = MILESTONES,
  issues = [],
}: { milestones?: Milestone[]; issues?: Issue[] } = {}) {
  server.use(
    http.get('/api/milestones', ({ request }) => {
      const projectId = new URL(request.url).searchParams.get('projectId');
      return HttpResponse.json(projectId === '1' ? milestones : []);
    }),
    http.get('/api/issues', () => HttpResponse.json(issues)),
  );
}

/**
 * 표의 행을 제목으로 찾는다.
 */
function getRow(title: string) {
  const row = screen.getByRole('link', { name: title }).closest('tr');
  if (!row) throw new Error(`${title} 행이 없음`);
  return row;
}

beforeEach(() => {
  // Given: 서버에 프로젝트가 만든 순서대로 3개 있음
  server.use(http.get('/api/projects', () => HttpResponse.json(PROJECTS)));
});

// sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
afterEach(() => {
  act(() => {
    toast.dismiss();
  });
});

describe('마일스톤 관리 화면 목록', () => {
  test('필터마다 몇 개인지 보이고, 닫힌 마일스톤은 서버 순서대로 맨 아래에 둔다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    expect(await screen.findByRole('button', { name: '전체 3' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '열림 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫힘 1' })).toBeInTheDocument();
    const titles = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getByRole('link').textContent);
    expect(titles).toEqual(['책 상세 개편', '11월 버그 수정', '저자 검색 고도화']);
  });

  test('주소로 같은 목록을 다시 열 수 있도록 고른 필터를 주소에 싣고 그 필터의 행만 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    const { router } = renderApp({ route: '/milestones?project=1' });

    // When
    await user.click(await screen.findByRole('button', { name: '닫힘 1' }));

    // Then
    expect(router.state.location.search).toBe('?project=1&state=closed');
    expect(screen.queryByRole('link', { name: '책 상세 개편' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '저자 검색 고도화' })).toBeInTheDocument();
  });

  test('보던 필터를 잃지 않도록 프로젝트를 바꿔도 필터는 주소에 그대로 둔다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    const { router } = renderApp({ route: '/milestones?project=1&state=closed' });

    // When
    await user.click(await screen.findByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then
    expect(router.state.location.search).toBe('?project=2&state=closed');
  });

  test('프로젝트를 바꿀 때 화면이 깜빡이지 않도록 새 목록을 받는 동안 보던 목록과 숫자를 그대로 둔다', async () => {
    // Given: 가계부 마일스톤은 응답을 붙잡아 둠
    const user = userEvent.setup();
    let releaseSecond = () => {};
    const secondResponse = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    serveMilestones();
    server.use(
      http.get('/api/milestones', async ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId !== '2') return HttpResponse.json(MILESTONES);
        await secondResponse;
        return HttpResponse.json([]);
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByRole('link', { name: '책 상세 개편' });

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then: 받는 동안은 보던 표와 숫자가 남음
    expect(screen.getByRole('link', { name: '책 상세 개편' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '전체 3' })).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: '마일스톤 목록 불러오는 중' }),
    ).not.toBeInTheDocument();

    // Then: 받고 나면 새 프로젝트 내용으로 바뀜
    releaseSecond();
    expect(await screen.findByText('가계부에 마일스톤이 없습니다')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '전체 0' })).toBeInTheDocument();
  });

  test('잘못된 진행을 보이지 않도록 바꾼 프로젝트의 이슈가 오기 전에는 새 마일스톤의 진행 칸을 비운다', async () => {
    // Given: 가계부 이슈는 응답을 붙잡아 둠
    const user = userEvent.setup();
    let releaseIssues = () => {};
    const issuesResponse = new Promise<void>((resolve) => {
      releaseIssues = resolve;
    });
    server.use(
      http.get('/api/milestones', ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId === '2') {
          return HttpResponse.json([
            buildMilestone({ id: 20, projectId: 2, title: '가계부 정리' }),
          ]);
        }
        return HttpResponse.json(MILESTONES);
      }),
      http.get('/api/issues', async ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId !== '2')
          return HttpResponse.json([buildIssue({ id: 1, number: 1, milestoneId: 7 })]);
        await issuesResponse;
        return HttpResponse.json([
          buildIssue({ id: 2, number: 1, projectId: 2, milestoneId: 20, status: 'DONE' }),
        ]);
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('0 / 1');

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then: 이슈가 오기 전에는 진행 칸이 비어 있음
    await screen.findByRole('link', { name: '가계부 정리' });
    expect(within(getRow('가계부 정리')).queryByText(/\d+ \/ \d+/)).not.toBeInTheDocument();

    // Then: 이슈가 오면 진행을 셈
    releaseIssues();
    expect(await within(getRow('가계부 정리')).findByText('1 / 1')).toBeInTheDocument();
  });

  test('잘못된 진행을 보이지 않도록 바꾼 프로젝트의 빈 이슈 목록이 먼저 와도 보던 마일스톤의 진행 칸을 비운다', async () => {
    // Given: 가계부 마일스톤은 응답을 붙잡아 두고, 가계부 이슈는 0개로 바로 옴
    const user = userEvent.setup();
    const milestonesGate = createResponseGate();
    server.use(
      http.get('/api/milestones', async ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId !== '2') return HttpResponse.json(MILESTONES);
        await milestonesGate.wait();
        return HttpResponse.json([buildMilestone({ id: 20, projectId: 2, title: '가계부 정리' })]);
      }),
      http.get('/api/issues', ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId === '2') return HttpResponse.json([]);
        return HttpResponse.json([buildIssue({ id: 1, number: 1, milestoneId: 7 })]);
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('0 / 1');

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then: 보던 마일스톤에 가계부의 빈 이슈 목록을 붙이지 않음
    await waitFor(() =>
      expect(within(getRow('책 상세 개편')).queryByText(/\d+ \/ \d+/)).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('0 / 0')).not.toBeInTheDocument();
    milestonesGate.release();
    await screen.findByRole('link', { name: '가계부 정리' });
    expect(within(getRow('가계부 정리')).getByText('0 / 0')).toBeInTheDocument();
  });

  test('잘못된 진행을 보이지 않도록 보던 프로젝트에 이슈가 없어도 바꾼 프로젝트의 이슈가 오기 전에는 진행 칸을 비운다', async () => {
    // Given: 독서 기록은 이슈가 0개이고, 가계부 이슈는 응답을 붙잡아 둠
    const user = userEvent.setup();
    const issuesGate = createResponseGate();
    server.use(
      http.get('/api/milestones', ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId === '2') {
          return HttpResponse.json([
            buildMilestone({ id: 20, projectId: 2, title: '가계부 정리' }),
          ]);
        }
        return HttpResponse.json(MILESTONES);
      }),
      http.get('/api/issues', async ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId !== '2') return HttpResponse.json([]);
        await issuesGate.wait();
        return HttpResponse.json([
          buildIssue({ id: 2, number: 1, projectId: 2, milestoneId: 20, status: 'DONE' }),
        ]);
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByRole('link', { name: '책 상세 개편' });
    await within(getRow('책 상세 개편')).findByText('0 / 0');

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then: 독서 기록의 빈 이슈 목록으로 가계부 마일스톤을 세지 않음
    await screen.findByRole('link', { name: '가계부 정리' });
    expect(within(getRow('가계부 정리')).queryByText(/\d+ \/ \d+/)).not.toBeInTheDocument();
    issuesGate.release();
    expect(await within(getRow('가계부 정리')).findByText('1 / 1')).toBeInTheDocument();
  });

  test('잘못된 주소로 들어와도 목록이 보이도록 없는 프로젝트는 기록을 남기지 않고 첫 프로젝트로 바꾼다', async () => {
    // Given
    serveMilestones();

    // When
    const { router } = renderApp({ route: '/milestones?project=99' });

    // Then
    expect(await screen.findByRole('link', { name: '책 상세 개편' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?project=1');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  test('제목을 누르면 상세로 가도록 제목은 그 마일스톤의 상세 링크다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    expect(await screen.findByRole('link', { name: '책 상세 개편' })).toHaveAttribute(
      'href',
      '/milestones/7',
    );
  });

  test('올해가 아닌 날짜도 헷갈리지 않도록 시작과 마감을 연도까지 보이고, 없으면 없음으로 보인다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    await screen.findByRole('link', { name: '책 상세 개편' });
    expect(within(getRow('책 상세 개편')).getByText('2025/12/20')).toBeInTheDocument();
    expect(within(getRow('11월 버그 수정')).getAllByText('없음')).toHaveLength(2);
  });

  test('얼마나 끝났는지 보이도록 진행 칸에 완료 수와 전체 수를 보인다', async () => {
    // Given
    serveMilestones({
      issues: [
        buildIssue({ id: 1, number: 1, milestoneId: 7, status: 'DONE' }),
        buildIssue({ id: 2, number: 2, milestoneId: 7 }),
        buildIssue({ id: 3, number: 3, milestoneId: null }),
      ],
    });

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    await screen.findByRole('link', { name: '책 상세 개편' });
    expect(await within(getRow('책 상세 개편')).findByText('1 / 2')).toBeInTheDocument();
    expect(within(getRow('11월 버그 수정')).getByText('0 / 0')).toBeInTheDocument();
  });

  test('틀린 숫자를 보이지 않도록 이슈 목록을 받지 못하면 진행 칸을 비운다', async () => {
    // Given
    serveMilestones();
    server.use(http.get('/api/issues', () => new HttpResponse(null, { status: 500 })));

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    await screen.findByRole('link', { name: '책 상세 개편' });
    expect(within(getRow('책 상세 개편')).queryByText(/\d+ \/ \d+/)).not.toBeInTheDocument();
  });
  test('화면 읽기 프로그램이 필터 묶음임을 알도록 필터 버튼을 이름 있는 묶음으로 감싼다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    const group = await screen.findByRole('group', { name: '상태 필터' });
    expect(await within(group).findByRole('button', { name: '전체 3' })).toBeInTheDocument();
  });
  test('불러오지 못한 것을 없는 것으로 읽지 않도록 목록을 받지 못하면 필터에 숫자를 보이지 않는다', async () => {
    // Given
    server.use(http.get('/api/milestones', () => HttpResponse.error()));

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    expect(await screen.findByText('마일스톤을 불러오지 못했습니다')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '전체' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '열림' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫힘' })).toBeInTheDocument();
  });
});

describe('마일스톤 관리 화면 행 동작', () => {
  test('열린 것은 닫고 닫힌 것은 다시 열도록 열린 행은 닫기, 닫힌 행은 재오픈과 삭제를 둔다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    await screen.findByRole('link', { name: '책 상세 개편' });
    const openRow = within(getRow('책 상세 개편'));
    expect(openRow.getByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(openRow.getByRole('button', { name: '삭제' })).toBeInTheDocument();
    const closedRow = within(getRow('저자 검색 고도화'));
    expect(closedRow.getByRole('button', { name: '재오픈' })).toBeInTheDocument();
    expect(closedRow.getByRole('button', { name: '삭제' })).toBeInTheDocument();
  });

  test('닫을 수 없는 이유를 알도록 열린 이슈가 있으면 닫기를 흐리고 마우스를 올리면 열린 이슈 수를 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones({
      issues: [
        buildIssue({ id: 1, number: 1, milestoneId: 7, status: 'DONE' }),
        buildIssue({ id: 2, number: 2, milestoneId: 7 }),
        buildIssue({ id: 3, number: 3, milestoneId: 7, status: 'IN_REVIEW' }),
        buildIssue({ id: 4, number: 4, milestoneId: 8, status: 'DONE' }),
      ],
    });
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('1 / 3');

    // When
    const closeButton = within(getRow('책 상세 개편')).getByRole('button', { name: '닫기' });
    await user.hover(closeButton);

    // Then
    expect(closeButton).toHaveAttribute('aria-disabled', 'true');
    expect(await screen.findByRole('tooltip')).toHaveTextContent('열린 이슈 2개');
    expect(
      within(getRow('11월 버그 수정')).getByRole('button', { name: '닫기' }),
    ).not.toHaveAttribute('aria-disabled');
  });

  test('지울 수 없는 이유를 알도록 끝난 것까지 이슈가 하나라도 있으면 삭제를 흐리고 마우스를 올리면 이슈 수를 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones({
      issues: [
        buildIssue({ id: 1, number: 1, milestoneId: 7, status: 'DONE' }),
        buildIssue({ id: 2, number: 2, milestoneId: 7, status: 'DONE' }),
      ],
    });
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('2 / 2');

    // When
    const deleteButton = within(getRow('책 상세 개편')).getByRole('button', { name: '삭제' });
    await user.hover(deleteButton);

    // Then
    expect(deleteButton).toHaveAttribute('aria-disabled', 'true');
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      '이슈 2개가 있어 삭제할 수 없습니다',
    );
    expect(
      within(getRow('11월 버그 수정')).getByRole('button', { name: '삭제' }),
    ).not.toHaveAttribute('aria-disabled');
  });

  test('서버가 다시 막으므로 이슈 목록을 받지 못하면 닫기와 삭제를 흐리지 않는다', async () => {
    // Given
    serveMilestones();
    server.use(http.get('/api/issues', () => new HttpResponse(null, { status: 500 })));

    // When
    renderApp({ route: '/milestones?project=1' });

    // Then
    await screen.findByRole('link', { name: '책 상세 개편' });
    const row = within(getRow('책 상세 개편'));
    expect(row.getByRole('button', { name: '닫기' })).not.toHaveAttribute('aria-disabled');
    expect(row.getByRole('button', { name: '삭제' })).not.toHaveAttribute('aria-disabled');
  });
});

describe('마일스톤 관리 화면 행 동작 누르기', () => {
  test('서버에 보내도 거절될 요청을 보내지 않도록 흐린 닫기를 누르면 요청 없이 열린 이슈 번호를 앞 3개까지 알린다', async () => {
    // Given
    const user = userEvent.setup();
    let closeRequestCount = 0;
    serveMilestones({
      issues: [
        buildIssue({ id: 1, number: 9, milestoneId: 7 }),
        buildIssue({ id: 2, number: 3, milestoneId: 7 }),
        buildIssue({ id: 3, number: 5, milestoneId: 7, status: 'IN_PROGRESS' }),
        buildIssue({ id: 4, number: 2, milestoneId: 7 }),
        buildIssue({ id: 5, number: 1, milestoneId: 7, status: 'DONE' }),
      ],
    });
    server.use(
      http.post('/api/milestones/:id/close', () => {
        closeRequestCount += 1;
        return HttpResponse.json(MILESTONES[0]);
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('1 / 5');

    // When
    await user.click(within(getRow('책 상세 개편')).getByRole('button', { name: '닫기' }));

    // Then
    expect(
      await screen.findByText('열린 이슈 4개가 남아 있어 닫을 수 없습니다: #2, #3, #5 외 1'),
    ).toBeInTheDocument();
    expect(closeRequestCount).toBe(0);
  });

  test('닫은 것은 행의 재오픈으로 다시 열 수 있어서 닫으면 되돌리기 없이 완료 토스트만 띄운다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(
      http.post('/api/milestones/:id/close', () =>
        HttpResponse.json({ ...MILESTONES[1], closedAt: '2026-11-29T00:00:00.000Z' }),
      ),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('11월 버그 수정')).getByRole('button', { name: '닫기' }));

    // Then
    expect(await screen.findByText('"11월 버그 수정" 마일스톤을 닫았습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
  });

  test('다른 탭이 사이에 이슈를 바꿨으면 서버가 준 번호로 거부를 알리고 흐림이 맞도록 이슈를 다시 받는다', async () => {
    // Given
    const user = userEvent.setup();
    let issues: Issue[] = [];
    serveMilestones();
    server.use(
      http.get('/api/issues', () => HttpResponse.json(issues)),
      http.post('/api/milestones/:id/close', () => {
        issues = [buildIssue({ id: 1, number: 4, milestoneId: 8 })];
        return HttpResponse.json(
          {
            code: 'MILESTONE_HAS_OPEN_ISSUES',
            message: 'has open issues',
            details: { openIssueNumbers: [4] },
          },
          { status: 409 },
        );
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('11월 버그 수정')).getByRole('button', { name: '닫기' }));

    // Then
    expect(
      await screen.findByText('열린 이슈 1개가 남아 있어 닫을 수 없습니다: #4'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(getRow('11월 버그 수정')).getByRole('button', { name: '닫기' }),
      ).toHaveAttribute('aria-disabled', 'true'),
    );
  });

  test('다시 시도할 수 있도록 닫기 요청이 실패하면 닫지 못했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(
      http.post('/api/milestones/:id/close', () => new HttpResponse(null, { status: 500 })),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('11월 버그 수정')).getByRole('button', { name: '닫기' }));

    // Then
    expect(
      await screen.findByText('마일스톤을 닫지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
  });

  test('다시 연 것을 알도록 재오픈을 누르면 다시 열었다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(
      http.post('/api/milestones/:id/reopen', () =>
        HttpResponse.json({ ...MILESTONES[2], closedAt: null }),
      ),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('저자 검색 고도화')).getByRole('button', { name: '재오픈' }));

    // Then
    expect(
      await screen.findByText('"저자 검색 고도화" 마일스톤을 다시 열었습니다.'),
    ).toBeInTheDocument();
  });

  test('다시 시도할 수 있도록 재오픈 요청이 실패하면 다시 열지 못했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(
      http.post('/api/milestones/:id/reopen', () => new HttpResponse(null, { status: 500 })),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('저자 검색 고도화')).getByRole('button', { name: '재오픈' }));

    // Then
    expect(
      await screen.findByText('마일스톤을 다시 열지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
  });

  test('서버에 보내도 거절될 요청을 보내지 않도록 흐린 삭제를 누르면 요청 없이 이슈를 먼저 옮기라고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    let deleteRequestCount = 0;
    serveMilestones({
      issues: [
        buildIssue({ id: 1, number: 1, milestoneId: 7, status: 'DONE' }),
        buildIssue({ id: 2, number: 2, milestoneId: 7 }),
      ],
    });
    server.use(
      http.delete('/api/milestones/:id', () => {
        deleteRequestCount += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findByText('1 / 2');

    // When
    await user.click(within(getRow('책 상세 개편')).getByRole('button', { name: '삭제' }));

    // Then
    expect(
      await screen.findByText(
        '이슈 2개가 있어 삭제할 수 없습니다. 이슈의 마일스톤을 먼저 옮겨 주세요.',
      ),
    ).toBeInTheDocument();
    expect(deleteRequestCount).toBe(0);
  });

  test('다른 탭이 사이에 이슈를 넣었으면 서버가 준 개수로 삭제 거부를 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(
      http.delete('/api/milestones/:id', () =>
        HttpResponse.json(
          { code: 'MILESTONE_HAS_ISSUES', message: 'has issues', details: { issueCount: 3 } },
          { status: 409 },
        ),
      ),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('11월 버그 수정')).getByRole('button', { name: '삭제' }));

    // Then
    expect(
      await screen.findByText(
        '이슈 3개가 있어 삭제할 수 없습니다. 이슈의 마일스톤을 먼저 옮겨 주세요.',
      ),
    ).toBeInTheDocument();
  });

  test('두 번째 요청이 없는 마일스톤으로 실패하지 않도록 삭제 요청 중에는 삭제를 다시 눌러도 보내지 않는다', async () => {
    // Given
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    let deleteRequestCount = 0;
    let releaseDelete = () => {};
    const deleteResponse = new Promise<void>((resolve) => {
      releaseDelete = resolve;
    });
    serveMilestones();
    server.use(
      http.delete('/api/milestones/:id', async () => {
        deleteRequestCount += 1;
        await deleteResponse;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');
    const deleteButton = within(getRow('11월 버그 수정')).getByRole('button', { name: '삭제' });

    // When
    await user.click(deleteButton);
    await user.click(deleteButton);
    releaseDelete();

    // Then
    expect(
      await screen.findByText('"11월 버그 수정" 마일스톤을 삭제했습니다.'),
    ).toBeInTheDocument();
    expect(deleteRequestCount).toBe(1);
  });

  test('이슈가 없는 마일스톤만 지울 수 있어 잃는 것이 적으므로 지우면 되돌리기 없이 완료 토스트만 띄운다', async () => {
    // Given
    const user = userEvent.setup();
    serveMilestones();
    server.use(http.delete('/api/milestones/:id', () => new HttpResponse(null, { status: 204 })));
    renderApp({ route: '/milestones?project=1' });
    await screen.findAllByText('0 / 0');

    // When
    await user.click(within(getRow('11월 버그 수정')).getByRole('button', { name: '삭제' }));

    // Then
    expect(
      await screen.findByText('"11월 버그 수정" 마일스톤을 삭제했습니다.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
  });
});

describe('마일스톤 관리 화면 빈 상태', () => {
  test('같은 버튼이 두 번 보이지 않도록 마일스톤이 없으면 안내만 보이고 새 마일스톤 버튼은 툴바에 하나만 둔다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=3' });

    // Then
    expect(await screen.findByText('블로그에 마일스톤이 없습니다')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '새 마일스톤' })).toHaveAttribute(
      'href',
      '/milestones/new?project=3',
    );
  });

  test('프로젝트를 바꿀 때 툴바가 사라졌다 나타나지 않도록 마일스톤이 없어도 필터를 0으로 보인다', async () => {
    // Given
    serveMilestones();

    // When
    renderApp({ route: '/milestones?project=3' });

    // Then
    await screen.findByText('블로그에 마일스톤이 없습니다');
    expect(screen.getByRole('button', { name: '전체 0' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '열림 0' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫힘 0' })).toBeInTheDocument();
  });

  test('필터 때문에 비었다는 것을 알도록 고른 필터에 맞는 것이 없으면 표 안에 한 줄로 알린다', async () => {
    // Given
    serveMilestones({ milestones: [MILESTONES[2]] });

    // When
    renderApp({ route: '/milestones?project=1&state=open' });

    // Then
    expect(await screen.findByText('열린 마일스톤 없음')).toBeInTheDocument();
  });

  test('없는지 아직 모르는 프로젝트를 없다고 말하지 않도록 빈 프로젝트에서 바꾸면 받는 동안 불러오는 중으로 보인다', async () => {
    // Given: 독서 기록 마일스톤은 응답을 붙잡아 둠
    const user = userEvent.setup();
    let releaseFirst = () => {};
    const firstResponse = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    serveMilestones();
    server.use(
      http.get('/api/milestones', async ({ request }) => {
        const projectId = new URL(request.url).searchParams.get('projectId');
        if (projectId !== '1') return HttpResponse.json([]);
        await firstResponse;
        return HttpResponse.json(MILESTONES);
      }),
    );
    renderApp({ route: '/milestones?project=3' });
    await screen.findByText('블로그에 마일스톤이 없습니다');

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '독서 기록' }));

    // Then: 받는 동안은 없다고 말하지 않음
    expect(screen.getByRole('status', { name: '마일스톤 목록 불러오는 중' })).toBeInTheDocument();
    expect(screen.queryByText(/에 마일스톤이 없습니다$/)).not.toBeInTheDocument();

    // Then: 받고 나면 표를 보임
    releaseFirst();
    expect(await screen.findByRole('link', { name: '책 상세 개편' })).toBeInTheDocument();
  });

  test('마일스톤을 만들 곳이 없으면 프로젝트부터 만들도록 안내한다', async () => {
    // Given
    server.use(http.get('/api/projects', () => HttpResponse.json([])));

    // When
    renderApp({ route: '/milestones' });

    // Then
    expect(
      await screen.findByText('먼저 프로젝트 관리에서 프로젝트를 추가해 주세요.'),
    ).toBeInTheDocument();
  });
});
