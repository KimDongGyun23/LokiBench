import type { Issue } from '@lokibench/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { buildTrends, serveDashboard } from '@/pages/dashboard/test-data';
import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';
import { buildIssue, buildMilestone } from '@/test/test-data';

beforeEach(() => {
  // Given: 오늘은 로컬 2026-12-09 수요일 (이번 주는 12/7부터 12/13까지)
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 9, 9));
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

const CLOSED_AT = '2026-12-01T03:00:00.000Z';

// 서버 순서 (열린 것은 마감 빠른 순, 닫힌 것은 뒤)
const MILESTONES = [
  buildMilestone({ id: 2, title: '12월 결산', projectId: 2, due: '2026-12-08' }),
  buildMilestone({ id: 1, title: '책 고르기', due: '2026-12-15' }),
  buildMilestone({ id: 3, title: '글 이전', projectId: 3 }),
  buildMilestone({ id: 4, title: '지난 묶음', closedAt: CLOSED_AT }),
];

const ISSUES: Issue[] = [
  buildIssue({
    id: 1,
    title: '소설 고르기',
    milestoneId: 1,
    due: '2026-12-12',
    status: 'IN_PROGRESS',
  }),
  buildIssue({ id: 2, title: '도서관 예약', milestoneId: 1, status: 'DONE', closedAt: CLOSED_AT }),
  buildIssue({ id: 3, title: '카드 명세서 확인', projectId: 2, milestoneId: 2, due: '2026-12-08' }),
  buildIssue({ id: 4, title: '글 목록 나누기', projectId: 3, due: '2026-12-20' }),
  buildIssue({ id: 5, title: '서평 초안', status: 'IN_REVIEW' }),
];

// 열린 이슈 표의 행에서 번호만 꺼냄
function readRowNumbers(): string[] {
  const table = screen.getByRole('table', { name: '열린 이슈' });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '');
}

describe('현황', () => {
  test('지금 남은 일의 양을 보도록 열린 이슈, 열린 마일스톤, 이번 주 마감 수를 보인다', async () => {
    // Given
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const status = await screen.findByRole('region', { name: '현황' });
    expect(within(status).getByRole('group', { name: '열린 이슈' })).toHaveTextContent('4');
    expect(within(status).getByRole('group', { name: '열린 마일스톤' })).toHaveTextContent('3');
    expect(within(status).getByRole('group', { name: '이번 주 마감' })).toHaveTextContent('2');
  });

  test('사이드바의 대시보드가 실제 화면을 열도록 준비 중 안내가 없다', async () => {
    // Given
    serveDashboard();

    // When
    renderApp({ route: '/dashboard' });

    // Then
    expect(await screen.findByRole('region', { name: '현황' })).toBeInTheDocument();
    expect(screen.queryByText('준비 중인 화면')).not.toBeInTheDocument();
  });
});

describe('추이 최근 12주', () => {
  test('최근 흐름을 숫자로 보도록 주 평균 처리량, 평균 처리일, 마감 준수율을 보인다', async () => {
    // Given: 12주 동안 10건 닫음
    const trends = buildTrends({ averageLeadDays: 5.83, dueComplianceRate: 0.75 });
    trends.weeks[3] = { ...trends.weeks[3], closedCount: 4 };
    trends.weeks[11] = { ...trends.weeks[11], closedCount: 6 };
    serveDashboard({ trends });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const trend = await screen.findByRole('region', { name: '추이' });
    expect(within(trend).getByRole('group', { name: '주 평균 처리량' })).toHaveTextContent('0.8');
    expect(within(trend).getByRole('group', { name: '평균 처리일' })).toHaveTextContent('5.8d');
    expect(within(trend).getByRole('group', { name: '마감 준수율' })).toHaveTextContent('75%');
  });

  test('기준이 없는 값을 0으로 오해하지 않도록 닫은 이슈가 없으면 평균 처리일과 마감 준수율은 - 다', async () => {
    // Given
    serveDashboard();

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const trend = await screen.findByRole('region', { name: '추이' });
    expect(within(trend).getByRole('group', { name: '주 평균 처리량' })).toHaveTextContent('0.0');
    expect(within(trend).getByRole('group', { name: '평균 처리일' })).toHaveTextContent(
      /^평균 처리일-$/,
    );
    expect(within(trend).getByRole('group', { name: '마감 준수율' })).toHaveTextContent(
      /^마감 준수율-$/,
    );
  });

  test('어느 주인지 알도록 막대 아래 주 월요일 날짜를 두고 0인 막대 위 값은 숨긴다', async () => {
    // Given
    const trends = buildTrends();
    trends.weeks[11] = { ...trends.weeks[11], createdCount: 3, closedCount: 0 };
    serveDashboard({ trends });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const chart = await screen.findByRole('list', { name: '주간 생성 vs 닫음' });
    const weeks = within(chart).getAllByRole('listitem');
    expect(weeks).toHaveLength(12);
    expect(weeks[0]).toHaveTextContent(/^9\/21$/);
    expect(weeks[11]).toHaveTextContent(/^312\/7$/);
  });

  test('좁은 칸에서도 날짜가 넘치지 않도록 해가 바뀐 뒤에도 작년 주를 연도 없이 M/D로 보인다', async () => {
    // Given: 오늘은 2027-01-06, 12주는 2026-10-19부터 2027-01-04까지
    vi.setSystemTime(new Date(2027, 0, 6, 9));
    const weekStarts = Array.from({ length: 12 }, (_, index) => {
      const weekStart = new Date(2026, 9, 19 + 7 * index);
      const month = String(weekStart.getMonth() + 1).padStart(2, '0');
      const day = String(weekStart.getDate()).padStart(2, '0');
      return `${weekStart.getFullYear()}-${month}-${day}`;
    });
    serveDashboard({
      trends: buildTrends({
        weeks: weekStarts.map((weekStart) => ({ weekStart, createdCount: 0, closedCount: 0 })),
      }),
    });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const chart = await screen.findByRole('list', { name: '주간 생성 vs 닫음' });
    const weeks = within(chart).getAllByRole('listitem');
    expect(weeks[0]).toHaveTextContent(/^10\/19$/);
    expect(weeks[10]).toHaveTextContent(/^12\/28$/);
    expect(weeks[11]).toHaveTextContent(/^1\/4$/);
  });

  test('어느 단계에서 오래 머무는지 보도록 상태마다 평균 체류일을 보인다', async () => {
    // Given
    serveDashboard({
      trends: buildTrends({ averageDwellDays: { TODO: 3.4, IN_PROGRESS: 1.94, IN_REVIEW: 0 } }),
    });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const chart = await screen.findByRole('list', { name: '구간별 평균 체류일' });
    expect(
      within(chart)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['To do3.4d', 'In progress1.9d', 'In review0.0d']);
  });
});

describe('열린 마일스톤 진행률', () => {
  test('급한 묶음부터 보도록 마감 빠른 순으로 닫힌 수 / 전체 수와 D-n을 보이고 마감 없으면 없음을 보인다', async () => {
    // Given
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const card = await screen.findByRole('list', { name: '열린 마일스톤 진행률' });
    const rows = within(card).getAllByRole('listitem');
    expect(rows.map((row) => within(row).getByRole('link').textContent)).toEqual([
      '12월 결산',
      '책 고르기',
      '글 이전',
    ]);
    expect(rows[0]).toHaveTextContent('0 / 1');
    expect(rows[0]).toHaveTextContent('D+1');
    expect(rows[1]).toHaveTextContent('1 / 2');
    expect(rows[1]).toHaveTextContent('D-6');
    expect(rows[2]).toHaveTextContent('0 / 0');
    expect(rows[2]).toHaveTextContent('없음');
  });

  test('그 묶음의 일을 바로 보도록 행을 누르면 그 프로젝트 보드로 가서 접혀 있던 레인을 펼친다', async () => {
    // Given: 책 고르기 레인을 접어 둠
    const user = userEvent.setup();
    localStorage.setItem('lokibench.board.collapsed.1', '["m1"]');
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    const { router } = renderApp({ route: '/dashboard' });
    const card = await screen.findByRole('list', { name: '열린 마일스톤 진행률' });

    // When
    await user.click(within(card).getByText('1 / 2'));

    // Then
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    expect(router.state.location.pathname).toBe('/projects/1');
    expect(within(lane).getByRole('button', { name: /책 고르기/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(localStorage.getItem('lokibench.board.collapsed.1')).toBe('[]');
  });

  test('사용자가 다시 접은 레인을 지키도록 보드에서 접고 다른 탭에 갔다 돌아오면 그 레인은 접혀 있다', async () => {
    // Given: 진행률 행으로 보드에 와서 펼쳐진 레인을 다시 접음
    const user = userEvent.setup();
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    const { router } = renderApp({ route: '/dashboard' });
    const card = await screen.findByRole('list', { name: '열린 마일스톤 진행률' });
    await user.click(within(card).getByText('1 / 2'));
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    await user.click(within(lane).getByRole('button', { name: /책 고르기/ }));

    // When
    await user.click(screen.getByRole('link', { name: '테이블' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/1/table'));
    await act(() => router.navigate(-1));

    // Then
    const backLane = await screen.findByRole('region', { name: '책 고르기' });
    expect(within(backLane).getByRole('button', { name: /책 고르기/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  test('빈 카드로 오해하지 않도록 열린 마일스톤이 없으면 없음을 보인다', async () => {
    // Given
    serveDashboard({ issues: ISSUES });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const card = await screen.findByRole('region', { name: '열린 마일스톤 진행률' });
    expect(within(card).getByText('없음')).toBeInTheDocument();
  });
});

describe('열린 이슈 표', () => {
  test('모든 프로젝트의 할 일을 한곳에서 고르도록 열린 이슈를 마감 빠른 순으로 한 표에 보인다', async () => {
    // Given
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });

    // When
    renderApp({ route: '/dashboard' });

    // Then
    const table = await screen.findByRole('table', { name: '열린 이슈' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['번호', '프로젝트', '제목', '마일스톤', '상태', '마감']);
    expect(within(table).getByRole('columnheader', { name: '마감' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(readRowNumbers()).toEqual(['#3', '#1', '#4', '#5']);
    const firstRow = within(table).getAllByRole('row')[1];
    expect(firstRow).toHaveTextContent('가계부');
    expect(firstRow).toHaveTextContent('12월 결산');
    expect(firstRow).toHaveTextContent('To do');
    expect(firstRow).toHaveTextContent('D+1');
    expect(within(table).getAllByRole('row')[4]).toHaveTextContent('미지정');
  });

  test('보던 순서를 잃지 않도록 프로젝트 열 머리로 바꾼 정렬이 다시 열어도 남는다', async () => {
    // Given
    const user = userEvent.setup();
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    const { unmount } = renderApp({ route: '/dashboard' });
    await screen.findByRole('table', { name: '열린 이슈' });

    // When
    await user.click(screen.getByRole('button', { name: '프로젝트' }));
    unmount();
    renderApp({ route: '/dashboard' });

    // Then: 가계부, 독서 기록(마감 순), 블로그
    await screen.findByRole('table', { name: '열린 이슈' });
    expect(readRowNumbers()).toEqual(['#3', '#1', '#5', '#4']);
  });

  test('빈 표 머리만 남지 않도록 열린 이슈가 없으면 열린 이슈 없음만 보인다', async () => {
    // Given
    serveDashboard();

    // When
    renderApp({ route: '/dashboard' });

    // Then
    expect(await screen.findByText('열린 이슈 없음')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: '열린 이슈' })).not.toBeInTheDocument();
  });

  test('표에서 바로 마무리하도록 행을 눌러 Done으로 저장하면 표, 숫자, 추이가 함께 바뀐다', async () => {
    // Given
    const user = userEvent.setup();
    let issues = ISSUES;
    let trendRequestCount = 0;
    serveDashboard({ milestones: MILESTONES, issues });
    server.use(
      http.get('/api/issues', () => HttpResponse.json(issues)),
      http.get('/api/issues/trends', () => {
        trendRequestCount += 1;
        return HttpResponse.json(buildTrends());
      }),
      http.patch('/api/issues/:id', () => {
        issues = issues.map((issue) =>
          issue.id === 4
            ? { ...issue, status: 'DONE', closedAt: '2026-12-09T00:00:00.000Z' }
            : issue,
        );
        return HttpResponse.json(issues.find(({ id }) => id === 4));
      }),
    );
    renderApp({ route: '/dashboard' });
    await user.click(await screen.findByRole('button', { name: '글 목록 나누기' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('combobox', { name: '상태' }));
    await user.click(await screen.findByRole('option', { name: 'Done' }));

    // When
    await user.click(within(dialog).getByRole('button', { name: '저장' }));

    // Then
    await waitFor(() => expect(readRowNumbers()).toEqual(['#3', '#1', '#5']));
    const status = screen.getByRole('region', { name: '현황' });
    expect(within(status).getByRole('group', { name: '열린 이슈' })).toHaveTextContent('3');
    expect(trendRequestCount).toBe(2);
  });
});

describe('받지 못했을 때', () => {
  test('일부만 그려 잘못 읽지 않도록 추이를 받지 못하면 안내를 보이고 다시 시도하면 그린다', async () => {
    // Given
    const user = userEvent.setup();
    let isTrendsDown = true;
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    server.use(
      http.get('/api/issues/trends', () =>
        isTrendsDown ? HttpResponse.error() : HttpResponse.json(buildTrends()),
      ),
    );
    renderApp({ route: '/dashboard' });
    expect(await screen.findByText('대시보드를 불러오지 못했습니다')).toBeInTheDocument();

    // When
    isTrendsDown = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await screen.findByRole('region', { name: '현황' })).toBeInTheDocument();
  });

  test('느린 목록을 기다리지 않고 다시 시도할 수 있도록 다른 목록을 받는 중이어도 버튼을 막지 않는다', async () => {
    // Given: 추이는 실패하고 이슈 목록은 아직 오지 않음
    const user = userEvent.setup();
    const gate = createResponseGate();
    let trendRequestCount = 0;
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    server.use(
      http.get('/api/issues', async () => {
        await gate.wait();
        return HttpResponse.json(ISSUES);
      }),
      http.get('/api/issues/trends', () => {
        trendRequestCount += 1;
        return trendRequestCount === 1 ? HttpResponse.error() : HttpResponse.json(buildTrends());
      }),
    );
    renderApp({ route: '/dashboard' });

    // When
    await user.click(await screen.findByRole('button', { name: '다시 시도' }));

    // Then
    await waitFor(() => expect(trendRequestCount).toBe(2));
    gate.release();
    expect(await screen.findByRole('region', { name: '현황' })).toBeInTheDocument();
  });

  test('보던 대시보드를 잃지 않도록 다시 받기가 실패해도 받은 현황을 그대로 둔다', async () => {
    // Given
    serveDashboard({ milestones: MILESTONES, issues: ISSUES });
    const { queryClient } = renderApp({ route: '/dashboard' });
    expect(await screen.findByRole('region', { name: '현황' })).toBeInTheDocument();
    server.use(http.get('/api/issues', () => HttpResponse.error()));

    // When
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['issues'] });
      // 조회 캐시는 바뀐 상태를 다음 틱에 묶어 알리므로 화면이 다시 그려질 때까지 한 틱 기다림
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Then
    expect(screen.getByRole('region', { name: '현황' })).toBeInTheDocument();
    expect(screen.queryByText('대시보드를 불러오지 못했습니다')).not.toBeInTheDocument();
  });
});
