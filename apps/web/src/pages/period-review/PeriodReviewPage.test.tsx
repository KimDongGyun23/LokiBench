import type { Issue } from '@lokibench/shared/contracts';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { servePeriodReview } from '@/pages/period-review/test-data';
import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';
import { buildIssue, buildMilestone, PROJECTS } from '@/test/test-data';

beforeEach(() => {
  // Given: 오늘은 로컬 2026-10-25 일요일, 이번 주는 10/19 ~ 10/25
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 25, 9));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
  act(() => {
    toast.dismiss();
  });
});

// 로컬 시각을 서버가 주는 글자로 적음 (month는 1부터)
function at(month: number, day: number, hour = 9) {
  return new Date(2026, month - 1, day, hour).toISOString();
}

const MILESTONES = [buildMilestone({ id: 1, title: '책 상세 개편', closedAt: at(10, 24) })];

const ISSUES: Issue[] = [
  // 이번 주에 만들어 닫음 (4일)
  buildIssue({
    id: 12,
    title: '완독 배지',
    status: 'DONE',
    createdAt: at(10, 19),
    closedAt: at(10, 23),
  }),
  // 지난주에 만들어 이번 주에 닫음 (6일)
  buildIssue({
    id: 15,
    title: '서평 본문 꾸미기',
    milestoneId: 1,
    status: 'DONE',
    createdAt: at(10, 16),
    closedAt: at(10, 22),
  }),
  // 지난주에 만들어 8일째 진행 중
  buildIssue({
    id: 18,
    title: '지출 삭제 고치기',
    projectId: 2,
    status: 'IN_PROGRESS',
    createdAt: at(10, 13),
    statusChangedAt: at(10, 17),
  }),
  // 이번 주에 만든 할 일
  buildIssue({ id: 20, title: '글 목록 정렬', projectId: 3, createdAt: at(10, 20) }),
  // 지지난주에 만들어 지난주에 닫음 (6일)
  buildIssue({
    id: 9,
    title: '독서 목표 정하기',
    status: 'DONE',
    createdAt: at(10, 8),
    closedAt: at(10, 14),
  }),
  // 9월에 만들어 닫음 (2일)
  buildIssue({
    id: 3,
    title: '책장 만들기',
    status: 'DONE',
    createdAt: at(9, 18),
    closedAt: at(9, 20),
  }),
];

// 섹션 이름으로 그 섹션을 찾음
function findSection(name: string) {
  return screen.findByRole('region', { name });
}

// 카드 제목으로 그 카드를 찾음
function getCard(name: string) {
  return within(screen.getByRole('group', { name }));
}

describe('주간', () => {
  test('한 주를 돌아보도록 기간, 지난주와 견준 숫자 넷, 닫은 이슈, 멈춘 이슈를 보인다', async () => {
    // Given
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });

    // When
    renderApp({ route: '/week' });

    // Then
    const closed = await findSection('닫은 이슈');
    expect(screen.getByRole('heading', { name: '주간' })).toBeInTheDocument();
    expect(screen.getByText('10/19 ~ 10/25')).toBeInTheDocument();
    expect(screen.queryByText('준비 중인 화면')).not.toBeInTheDocument();

    expect(getCard('닫음').getByText('2')).toBeInTheDocument();
    expect(getCard('닫음').getByText('지난주 1')).toBeInTheDocument();
    expect(getCard('새로 생김').getByText('2')).toBeInTheDocument();
    expect(getCard('새로 생김').getByText('지난주 2')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('5.0d')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('지난주 6.0d')).toBeInTheDocument();
    expect(getCard('닫은 마일스톤').getByText('1')).toBeInTheDocument();
    expect(getCard('닫은 마일스톤').getByText('책 상세 개편')).toBeInTheDocument();

    expect(closed).toHaveTextContent('닫은 이슈 2');
    const closedRows = within(closed).getAllByRole('listitem');
    expect(closedRows).toHaveLength(2);
    expect(within(closedRows[0]).getByText('#12')).toBeInTheDocument();
    expect(within(closedRows[0]).getByRole('button', { name: '완독 배지' })).toBeVisible();
    expect(within(closedRows[0]).getByText('Done')).toBeInTheDocument();
    expect(within(closedRows[0]).getByText('총 4d')).toBeInTheDocument();
    expect(within(closedRows[1]).getByText('총 6d')).toBeInTheDocument();

    const stalled = await findSection('7일 이상 멈춘 이슈');
    expect(stalled).toHaveTextContent('7일 이상 멈춘 이슈 1');
    expect(within(stalled).getByText('#18')).toBeInTheDocument();
    expect(within(stalled).getByText('In progress')).toBeInTheDocument();
    expect(within(stalled).getByText('8d')).toBeInTheDocument();
  });

  test('지난 기간을 그때의 기록으로 읽도록 지난주로 옮기면 그 주의 숫자와 목록만 보이고 새로 받지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    const requestCounts = { issues: 0, milestones: 0, projects: 0 };
    servePeriodReview();
    server.use(
      http.get('/api/issues', () => {
        requestCounts.issues += 1;
        return HttpResponse.json(ISSUES);
      }),
      http.get('/api/milestones', () => {
        requestCounts.milestones += 1;
        return HttpResponse.json(MILESTONES);
      }),
      http.get('/api/projects', () => {
        requestCounts.projects += 1;
        return HttpResponse.json(PROJECTS);
      }),
    );
    const { router } = renderApp({ route: '/week' });
    await findSection('7일 이상 멈춘 이슈');

    // When
    await user.click(screen.getByRole('button', { name: '← 지난주' }));

    // Then
    expect(await screen.findByText('10/12 ~ 10/18')).toBeInTheDocument();
    expect(getCard('닫음').getByText('1')).toBeInTheDocument();
    expect(getCard('닫음').getByText('지난주 0')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('6.0d')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('지난주 -')).toBeInTheDocument();
    expect(getCard('닫은 마일스톤').getByText('0')).toBeInTheDocument();
    expect(getCard('닫은 마일스톤').getByText('없음')).toBeInTheDocument();
    const closed = await findSection('닫은 이슈');
    expect(within(closed).getByText('#9')).toBeInTheDocument();
    expect(within(closed).queryByText('#12')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '7일 이상 멈춘 이슈' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?date=2026-10-12');
    // 늦게 떠나는 요청까지 세도록 한 틱 기다림
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(requestCounts).toEqual({ issues: 1, milestones: 1, projects: 1 });
  });

  test('아직 오지 않은 주는 기록이 없으므로 이번 주에서는 다음주로 가지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    const { router } = renderApp({ route: '/week' });
    await findSection('닫은 이슈');
    const nextButton = screen.getByRole('button', { name: '다음주 →' });

    // When
    await user.click(nextButton);

    // Then
    expect(nextButton).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('10/19 ~ 10/25')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  test('지난주에서 다음주를 눌러 이번 주로 돌아오면 주소에서 날짜가 빠진다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    const { router } = renderApp({ route: '/week?date=2026-10-12' });
    expect(await screen.findByText('10/12 ~ 10/18')).toBeInTheDocument();

    // When
    await user.click(screen.getByRole('button', { name: '다음주 →' }));

    // Then
    expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  test('같은 주가 한 주소로 모이도록 주 중간 날짜로 열면 그 주를 보이고 주소를 월요일로 고친다', async () => {
    // Given
    servePeriodReview();

    // When
    const { router } = renderApp({ route: '/week?date=2026-10-15' });

    // Then
    expect(await screen.findByText('10/12 ~ 10/18')).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.search).toBe('?date=2026-10-12');
    });
  });

  test.each(['2999-01-01', '2026-02-30', '2026-10-22', '2026-10-19'])(
    '잘못된 주소로도 화면이 열리도록 볼 수 없는 날짜나 이번 주 날짜(%s)로 열면 이번 주를 보이고 주소에서 날짜를 뗀다',
    async (date) => {
      // Given
      servePeriodReview();

      // When
      const { router } = renderApp({ route: `/week?date=${date}` });

      // Then
      expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();
      await waitFor(() => {
        expect(router.state.location.search).toBe('');
      });
    },
  );

  test('지난주를 보다가도 지금으로 돌아오도록 사이드바의 주간을 누르면 이번 주를 보인다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    renderApp({ route: '/week?date=2026-10-12' });
    expect(await screen.findByText('10/12 ~ 10/18')).toBeInTheDocument();

    // When
    await user.click(screen.getByRole('link', { name: '주간' }));

    // Then
    expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();
  });

  test('빈 주도 같은 모양으로 읽히도록 숫자는 0과 줄표로, 목록은 없음으로 보인다', async () => {
    // Given
    servePeriodReview();

    // When
    renderApp({ route: '/week' });

    // Then
    const closed = await findSection('닫은 이슈');
    expect(closed).toHaveTextContent('닫은 이슈 0');
    expect(within(closed).getByText('없음')).toBeInTheDocument();
    expect(getCard('닫음').getByText('0')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('-')).toBeInTheDocument();
    expect(getCard('닫은 마일스톤').getByText('없음')).toBeInTheDocument();
    expect(within(await findSection('7일 이상 멈춘 이슈')).getByText('없음')).toBeInTheDocument();
  });

  test('다음 주에 다시 봤을 때 지난주를 이번 주로 보이지 않도록 창으로 돌아오면 지금 기간을 새로 잡는다', async () => {
    // Given
    servePeriodReview();
    renderApp({ route: '/week' });
    expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();

    // When
    vi.setSystemTime(new Date(2026, 9, 26, 9));
    fireEvent.focus(window);

    // Then
    expect(await screen.findByText('10/26 ~ 11/1')).toBeInTheDocument();
  });
});

describe('월간', () => {
  test('한 달을 돌아보도록 기간, 지난달과 견준 숫자, 닫은 날짜가 붙은 닫은 이슈를 보이고 멈춘 이슈는 두지 않는다', async () => {
    // Given
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });

    // When
    renderApp({ route: '/month' });

    // Then
    const closed = await findSection('닫은 이슈');
    expect(screen.getByRole('heading', { name: '월간' })).toBeInTheDocument();
    expect(screen.getByText('2026년 10월')).toBeInTheDocument();
    expect(getCard('닫음').getByText('3')).toBeInTheDocument();
    expect(getCard('닫음').getByText('지난달 1')).toBeInTheDocument();
    expect(getCard('새로 생김').getByText('5')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('5.3d')).toBeInTheDocument();
    expect(getCard('평균 처리일').getByText('지난달 2.0d')).toBeInTheDocument();
    expect(closed).toHaveTextContent('닫은 이슈 3');
    expect(within(closed).getByText('총 6d, 10/22 닫힘')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '7일 이상 멈춘 이슈' })).not.toBeInTheDocument();
  });

  test('지난달을 다시 보도록 지난달을 누르면 그 달의 숫자와 목록을 보인다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    const { router } = renderApp({ route: '/month' });
    await findSection('닫은 이슈');

    // When
    await user.click(screen.getByRole('button', { name: '← 지난달' }));

    // Then
    expect(await screen.findByText('2026년 9월')).toBeInTheDocument();
    const closed = await findSection('닫은 이슈');
    expect(within(closed).getByText('총 2d, 9/20 닫힘')).toBeInTheDocument();
    expect(getCard('닫음').getByText('지난달 0')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?date=2026-09-01');
  });

  test('아직 오지 않은 달은 기록이 없으므로 이번 달에서는 다음달로 가지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    const { router } = renderApp({ route: '/month' });
    await findSection('닫은 이슈');
    const nextButton = screen.getByRole('button', { name: '다음달 →' });

    // When
    await user.click(nextButton);

    // Then
    expect(nextButton).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('2026년 10월')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  test('같은 달이 한 주소로 모이도록 달 중간 날짜로 열면 그 달을 보이고 주소를 1일로 고친다', async () => {
    // Given
    servePeriodReview();

    // When
    const { router } = renderApp({ route: '/month?date=2026-09-17' });

    // Then
    expect(await screen.findByText('2026년 9월')).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.search).toBe('?date=2026-09-01');
    });
  });
});

describe('키보드로 보는 설명', () => {
  test('잘린 이름을 키보드로도 읽도록 닫은 마일스톤 이름에 포커스가 가면 전체 이름을 띄운다', async () => {
    // Given
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    renderApp({ route: '/week' });
    await findSection('닫은 이슈');

    // When
    act(() => {
      getCard('닫은 마일스톤').getByText('책 상세 개편').focus();
    });

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('책 상세 개편');
  });

  test('숫자의 뜻을 키보드로도 알 수 있도록 멈춘 이슈의 체류일에 포커스가 가면 설명을 띄운다', async () => {
    // Given
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    renderApp({ route: '/week' });
    const stalled = await findSection('7일 이상 멈춘 이슈');

    // When
    act(() => {
      within(stalled).getByText('8d').focus();
    });

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('현재 구간 체류일');
  });
});

describe('주간과 월간 오가기', () => {
  test('화면을 열 때의 지금으로 보도록 주간을 열어 둔 채 달이 바뀐 뒤 월간으로 가면 새 달을 이번 달로 보인다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    renderApp({ route: '/week' });
    expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();
    vi.setSystemTime(new Date(2026, 10, 2, 9));

    // When
    await user.click(screen.getByRole('link', { name: '월간' }));

    // Then
    expect(await screen.findByText('2026년 11월')).toBeInTheDocument();
  });

  test('다른 화면에서 연 창이 따라오지 않도록 월간에서 수정 창을 연 채 주간으로 돌아가면 창이 닫혀 있다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    const { router } = renderApp({ route: '/week' });
    await findSection('닫은 이슈');
    await user.click(screen.getByRole('link', { name: '월간' }));
    expect(await screen.findByText('2026년 10월')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '독서 목표 정하기' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // When
    await act(() => router.navigate(-1));

    // Then
    expect(await screen.findByText('10/19 ~ 10/25')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('이슈 열기', () => {
  test('잘못 닫은 일을 바로잡도록 행을 눌러 To do로 저장하면 그 이슈가 목록에서 빠지고 닫음 수가 줄어든다', async () => {
    // Given
    const user = userEvent.setup();
    let issues = ISSUES;
    servePeriodReview({ issues, milestones: MILESTONES });
    server.use(
      http.get('/api/issues', () => HttpResponse.json(issues)),
      http.patch('/api/issues/:id', () => {
        issues = issues.map((issue) =>
          issue.id === 12 ? { ...issue, status: 'TODO', closedAt: null } : issue,
        );
        return HttpResponse.json(issues.find(({ id }) => id === 12));
      }),
    );
    renderApp({ route: '/week' });
    await user.click(await screen.findByRole('button', { name: '완독 배지' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('combobox', { name: '상태' }));
    await user.click(await screen.findByRole('option', { name: 'To do' }));

    // When
    await user.click(within(dialog).getByRole('button', { name: '저장' }));

    // Then
    await waitFor(async () => {
      expect(await findSection('닫은 이슈')).toHaveTextContent('닫은 이슈 1');
    });
    expect(screen.queryByRole('button', { name: '완독 배지' })).not.toBeInTheDocument();
    expect(getCard('닫음').getByText('1')).toBeInTheDocument();
  });

  test('멈춘 일을 바로 손대도록 멈춘 이슈 행을 누르면 그 이슈의 수정 창을 연다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    renderApp({ route: '/week' });
    const stalled = await findSection('7일 이상 멈춘 이슈');

    // When
    await user.click(within(stalled).getByText('8d'));

    // Then
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByDisplayValue('지출 삭제 고치기')).toBeInTheDocument();
  });
});

describe('마크다운 복사', () => {
  test('주간 보고에 그대로 붙여 넣도록 보는 주의 숫자와 닫은 이슈를 마크다운으로 클립보드에 넣는다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    renderApp({ route: '/week' });
    await findSection('닫은 이슈');

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    expect(await screen.findByText('클립보드에 복사했습니다')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      [
        '## 10/19 ~ 10/25 주간',
        '닫음 2, 새로 생김 2, 평균 처리일 5.0d',
        '- [미지정] #12 완독 배지',
        '- [책 상세 개편] #15 서평 본문 꾸미기',
        '',
      ].join('\n'),
    );
  });

  test('월간 보고는 보는 달의 것을 넣도록 지난달을 보며 복사하면 그 달의 보고를 클립보드에 넣는다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    renderApp({ route: '/month?date=2026-09-01' });
    await findSection('닫은 이슈');

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    await screen.findByText('클립보드에 복사했습니다');
    expect(await navigator.clipboard.readText()).toBe(
      [
        '## 2026년 9월 월간',
        '닫음 1, 새로 생김 1, 평균 처리일 2.0d',
        '- [미지정] #3 책장 만들기',
        '',
      ].join('\n'),
    );
  });

  test('복사되지 않은 것을 알 수 있도록 클립보드에 쓰지 못하면 실패를 알린다', async () => {
    // Given
    const user = userEvent.setup();
    servePeriodReview();
    renderApp({ route: '/week' });
    await findSection('닫은 이슈');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('거부됨'));

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    expect(await screen.findByText('복사하지 못했습니다')).toBeInTheDocument();
  });
});

describe('받는 동안과 받지 못했을 때', () => {
  test('받는 동안에는 복사할 내용이 없으므로 불러오는 중임을 알리고 버튼을 누를 수 없다', async () => {
    // Given
    const gate = createResponseGate();
    servePeriodReview();
    server.use(
      http.get('/api/issues', async () => {
        await gate.wait();
        return HttpResponse.json([]);
      }),
    );

    // When
    renderApp({ route: '/month' });

    // Then
    expect(await screen.findByRole('status', { name: '월간 불러오는 중' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '마크다운 복사' })).toBeDisabled();
    gate.release();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '마크다운 복사' })).toBeEnabled();
    });
  });

  test.each([
    { route: '/week', message: '주간을 불러오지 못했습니다', previous: '← 지난주' },
    { route: '/month', message: '월간을 불러오지 못했습니다', previous: '← 지난달' },
  ])(
    '일부만 세어 잘못 읽지 않도록 이슈 목록을 받지 못하면 안내를 보이고 다시 시도하면 그린다 ($route)',
    async ({ route, message, previous }) => {
      // Given
      const user = userEvent.setup();
      let isDown = true;
      servePeriodReview();
      server.use(
        http.get('/api/issues', () => (isDown ? HttpResponse.error() : HttpResponse.json([]))),
      );
      renderApp({ route });
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: previous })).toBeInTheDocument();

      // When
      isDown = false;
      await user.click(screen.getByRole('button', { name: '다시 시도' }));

      // Then
      expect(await findSection('닫은 이슈')).toBeInTheDocument();
    },
  );

  test.each(['/api/milestones', '/api/projects'])(
    '닫은 마일스톤이나 프로젝트 없이 세지 않도록 다른 목록(%s)을 받지 못해도 안내를 보이고 다시 시도하면 그린다',
    async (path) => {
      // Given
      const user = userEvent.setup();
      let isDown = true;
      servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
      server.use(
        http.get(path, () =>
          isDown
            ? HttpResponse.error()
            : HttpResponse.json(path === '/api/projects' ? PROJECTS : MILESTONES),
        ),
      );
      renderApp({ route: '/week' });
      // 프로젝트 목록을 받지 못하면 사이드바에도 같은 버튼이 생기므로 본문 안에서 찾음
      const main = within(screen.getByRole('main'));
      expect(await main.findByText('주간을 불러오지 못했습니다')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: '닫은 이슈' })).not.toBeInTheDocument();

      // When
      isDown = false;
      await user.click(main.getByRole('button', { name: '다시 시도' }));

      // Then
      expect(await findSection('닫은 이슈')).toHaveTextContent('닫은 이슈 2');
    },
  );

  test('보던 숫자를 잃지 않도록 받은 목록은 다시 받기가 실패해도 그대로 둔다', async () => {
    // Given
    servePeriodReview({ issues: ISSUES, milestones: MILESTONES });
    const { queryClient } = renderApp({ route: '/week' });
    expect(await findSection('닫은 이슈')).toHaveTextContent('닫은 이슈 2');
    server.use(http.get('/api/issues', () => HttpResponse.error()));

    // When
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['issues'] });
      // 조회 캐시는 바뀐 상태를 다음 틱에 묶어 알리므로 화면이 다시 그려질 때까지 한 틱 기다림
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Then
    expect(await findSection('닫은 이슈')).toHaveTextContent('닫은 이슈 2');
    expect(screen.queryByText('주간을 불러오지 못했습니다')).not.toBeInTheDocument();
  });
});
