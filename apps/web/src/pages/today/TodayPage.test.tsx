import {
  type DailyIssueChanges,
  type Issue,
  saveDailyMemoRequestSchema,
} from '@lokibench/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';

import { NO_CHANGES, serveToday } from '@/pages/today/test-data';
import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';
import { buildIssue, buildMilestone } from '@/test/test-data';

beforeEach(() => {
  // Given: 오늘은 로컬 2026-10-25 일요일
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

const MILESTONES = [
  buildMilestone({ id: 1, title: '책 상세 개편' }),
  buildMilestone({ id: 2, title: '가계부 버그 수정', projectId: 2 }),
];

const ISSUES: Issue[] = [
  buildIssue({
    id: 25,
    title: '서평 목록 정렬 고치기',
    projectId: 3,
    status: 'DONE',
    closedAt: '2026-10-25T01:00:00.000Z',
  }),
  buildIssue({
    id: 26,
    title: '지출 삭제 고치기',
    projectId: 2,
    milestoneId: 2,
    status: 'IN_PROGRESS',
  }),
  buildIssue({ id: 27, title: '용어 페이지 검색', projectId: 3 }),
  buildIssue({ id: 22, title: '책 상세 칸 더하기', milestoneId: 1, due: '2026-10-26' }),
  buildIssue({ id: 30, title: '독서 모임 신청', due: '2026-10-28' }),
];

// 10/25에 있던 일
const TODAY_CHANGES: DailyIssueChanges = {
  closed: [{ issueId: 25, statuses: ['IN_REVIEW', 'DONE'], leadDays: 1 }],
  progressed: [{ issueId: 26, statuses: ['TODO', 'IN_PROGRESS'] }],
  created: [{ issueId: 27, status: 'TODO' }],
};

// 10/24에 있던 일
const YESTERDAY_CHANGES: DailyIssueChanges = {
  ...NO_CHANGES,
  progressed: [{ issueId: 25, statuses: ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] }],
};

// 섹션 이름으로 그 섹션을 찾음
function findSection(name: string) {
  return screen.findByRole('region', { name });
}

describe('그날 목록', () => {
  test('그날 한 일을 한눈에 보도록 닫음, 진행, 새로 생김, 내일까지 마감을 개수와 함께 보인다', async () => {
    // Given
    serveToday({
      issues: ISSUES,
      milestones: MILESTONES,
      changesByDate: { '2026-10-25': TODAY_CHANGES },
    });

    // When
    renderApp({ route: '/today' });

    // Then
    const closed = await findSection('닫음');
    expect(screen.getByText('10월 25일 (일)')).toBeInTheDocument();
    expect(closed).toHaveTextContent('닫음 1');
    expect(within(closed).getByText('#25')).toBeInTheDocument();
    expect(within(closed).getByRole('button', { name: '서평 목록 정렬 고치기' })).toBeVisible();
    expect(within(closed).getByText('미지정')).toBeInTheDocument();
    expect(within(closed).getByText('In review → Done, 총 1d')).toBeInTheDocument();

    const progressed = await findSection('진행');
    expect(within(progressed).getByText('가계부 버그 수정')).toBeInTheDocument();
    expect(within(progressed).getByText('To do → In progress')).toBeInTheDocument();

    const created = await findSection('새로 생김');
    expect(within(created).getByText('#27')).toBeInTheDocument();
    expect(within(created).getByText('To do')).toBeInTheDocument();

    const due = await findSection('내일까지 마감');
    expect(due).toHaveTextContent('내일까지 마감 1');
    expect(within(due).getByText('D-1')).toBeInTheDocument();
    expect(within(due).queryByText('독서 모임 신청')).not.toBeInTheDocument();
  });

  test('빈 날도 같은 모양으로 읽히도록 항목이 없는 섹션은 숨기지 않고 없음을 보인다', async () => {
    // Given
    serveToday();

    // When
    renderApp({ route: '/today' });

    // Then
    for (const name of ['닫음', '진행', '새로 생김', '내일까지 마감']) {
      const section = await findSection(name);
      expect(section).toHaveTextContent(`${name} 0`);
      expect(within(section).getByText('없음')).toBeInTheDocument();
    }
  });

  test('목록에서 바로 마무리하도록 행을 눌러 Done으로 저장하면 그 이슈가 닫음으로 옮겨진다', async () => {
    // Given
    const user = userEvent.setup();
    let issues = ISSUES;
    let changes = TODAY_CHANGES;
    serveToday({ issues, milestones: MILESTONES });
    server.use(
      http.get('/api/issues', () => HttpResponse.json(issues)),
      http.get('/api/issues/daily-changes', () => HttpResponse.json(changes)),
      http.patch('/api/issues/:id', () => {
        issues = issues.map((issue) =>
          issue.id === 26
            ? { ...issue, status: 'DONE', closedAt: '2026-10-25T02:00:00.000Z' }
            : issue,
        );
        changes = {
          ...TODAY_CHANGES,
          closed: [
            ...TODAY_CHANGES.closed,
            { issueId: 26, statuses: ['TODO', 'IN_PROGRESS', 'DONE'], leadDays: 2 },
          ],
          progressed: [],
        };
        return HttpResponse.json(issues.find(({ id }) => id === 26));
      }),
    );
    renderApp({ route: '/today' });
    await user.click(await screen.findByRole('button', { name: '지출 삭제 고치기' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('combobox', { name: '상태' }));
    await user.click(await screen.findByRole('option', { name: 'Done' }));

    // When
    await user.click(within(dialog).getByRole('button', { name: '저장' }));

    // Then
    const closed = await findSection('닫음');
    expect(await within(closed).findByText('To do → Done, 총 2d')).toBeInTheDocument();
    expect(await findSection('진행')).toHaveTextContent('진행 0');
  });
});

describe('날짜 이동', () => {
  test('지난 날의 기록을 다시 보도록 어제를 누르면 그 날의 목록을 보이고 내일까지 마감은 보이지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday({
      issues: ISSUES,
      milestones: MILESTONES,
      changesByDate: { '2026-10-25': TODAY_CHANGES, '2026-10-24': YESTERDAY_CHANGES },
    });
    const { router } = renderApp({ route: '/today' });
    await findSection('내일까지 마감');

    // When
    await user.click(screen.getByRole('button', { name: '← 어제' }));

    // Then
    expect(await screen.findByText('10월 24일 (토)')).toBeInTheDocument();
    const progressed = await findSection('진행');
    expect(await within(progressed).findByText('To do → In review')).toBeInTheDocument();
    expect(await findSection('닫음')).toHaveTextContent('닫음 0');
    expect(screen.queryByRole('region', { name: '내일까지 마감' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?date=2026-10-24');
  });

  test('아직 오지 않은 날은 기록이 없으므로 오늘에서는 내일로 가지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const { router } = renderApp({ route: '/today' });
    await findSection('닫음');
    const nextButton = screen.getByRole('button', { name: '내일 →' });

    // When
    await user.click(nextButton);

    // Then
    expect(nextButton).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('10월 25일 (일)')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  test('지난 날짜에서 내일을 눌러 오늘로 돌아오면 주소에서 날짜가 빠진다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const { router } = renderApp({ route: '/today?date=2026-10-24' });
    expect(await screen.findByText('10월 24일 (토)')).toBeInTheDocument();

    // When
    await user.click(screen.getByRole('button', { name: '내일 →' }));

    // Then
    expect(await screen.findByText('10월 25일 (일)')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  test('잘못된 주소로도 화면이 열리도록 오늘보다 뒤인 날짜로 열면 오늘을 보이고 주소를 고친다', async () => {
    // Given
    serveToday();

    // When
    const { router } = renderApp({ route: '/today?date=2999-01-01' });

    // Then
    expect(await screen.findByText('10월 25일 (일)')).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
  });
});

describe('메모', () => {
  // 저장 요청을 받는 대로 적어 두는 가짜 서버를 깖
  function recordSaves() {
    const saves: { date: string; text: string }[] = [];
    server.use(
      http.put('/api/daily-memos/:date', async ({ params, request }) => {
        const save = {
          date: String(params.date),
          ...saveDailyMemoRequestSchema.parse(await request.json()),
        };
        saves.push(save);
        return HttpResponse.json(save);
      }),
    );
    return saves;
  }

  test('그날 적어 둔 글을 다시 보도록 보는 날짜의 메모를 보인다', async () => {
    // Given
    serveToday({ memosByDate: { '2026-10-25': '상세 개편은 메모만 남음' } });

    // When
    renderApp({ route: '/today' });

    // Then
    expect(await screen.findByRole('textbox', { name: '메모' })).toHaveValue(
      '상세 개편은 메모만 남음',
    );
  });

  test('저장 버튼 없이 쓰도록 글을 치다 멈추면 잠시 뒤 그 날짜로 글 전체를 한 번 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const saves = recordSaves();
    renderApp({ route: '/today' });

    // When
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // Then
    expect(saves).toEqual([]);
    await waitFor(
      () => {
        expect(saves).toEqual([{ date: '2026-10-25', text: '배포는 내일' }]);
      },
      { timeout: 2000 },
    );
  });

  test('마지막에 친 글을 잃지 않도록 치자마자 날짜를 옮기면 치던 날짜로 바로 저장하고 옮긴 날의 메모를 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday({ memosByDate: { '2026-10-24': '어제 적은 글' } });
    const saves = recordSaves();
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When
    await user.click(screen.getByRole('button', { name: '← 어제' }));

    // Then
    await waitFor(() => {
      expect(saves).toEqual([{ date: '2026-10-25', text: '배포는 내일' }]);
    });
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('어제 적은 글');
    });
  });

  test('마지막에 친 글을 잃지 않도록 치자마자 다른 화면으로 가도 바로 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const saves = recordSaves();
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When
    await user.click(screen.getByRole('link', { name: '주간' }));

    // Then
    await waitFor(() => {
      expect(saves).toEqual([{ date: '2026-10-25', text: '배포는 내일' }]);
    });
  });

  test('마지막에 친 글을 잃지 않도록 입력칸에 머문 채 화면이 바뀌어도 기다리던 저장을 취소하지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const saves = recordSaves();
    const { router } = renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When: 입력칸에서 나가지 않고 주소만 바뀜
    await act(() => router.navigate('/week'));

    // Then
    await waitFor(() => {
      expect(saves).toEqual([{ date: '2026-10-25', text: '배포는 내일' }]);
    });
  });

  test('같은 글을 두 번 보내지 않도록 저장한 뒤 입력칸에서 나가기만 하면 다시 저장하지 않는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    const saves = recordSaves();
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When: 입력칸에서 나가 바로 저장하고, 기다리던 저장 시간이 지남
    await user.tab();
    await waitFor(() => {
      expect(saves).toHaveLength(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 700));

    // Then
    expect(saves).toHaveLength(1);
  });

  test('먼저 보낸 글이 새 글을 덮지 않도록 저장이 끝나기 전에 더 치면 끝난 뒤 마지막 글을 다시 보낸다', async () => {
    // Given: 첫 저장의 응답을 잡아 둠
    const user = userEvent.setup();
    const gate = createResponseGate();
    const received: string[] = [];
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', async ({ params, request }) => {
        const { text } = saveDailyMemoRequestSchema.parse(await request.json());
        received.push(text);
        if (received.length === 1) await gate.wait();
        return HttpResponse.json({ date: String(params.date), text });
      }),
    );
    const { queryClient } = renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.type(memo, '첫 글');
    await user.tab();
    await waitFor(() => {
      expect(received).toEqual(['첫 글']);
    });

    // When
    await user.type(memo, ' 더 침');
    await user.tab();
    gate.release();

    // Then
    await waitFor(() => {
      expect(received).toEqual(['첫 글', '첫 글 더 침']);
    });
    await waitFor(() => {
      expect(queryClient.getQueryData(['daily-memos', '2026-10-25'])).toEqual({
        date: '2026-10-25',
        text: '첫 글 더 침',
      });
    });
    expect(memo).toHaveValue('첫 글 더 침');
  });

  test('저장되지 않은 것을 알 수 있도록 저장에 실패하면 안내와 다시 시도를 보이고 친 글은 남긴다', async () => {
    // Given
    const user = userEvent.setup();
    let isDown = true;
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', ({ params }) =>
        isDown
          ? HttpResponse.json({ code: 'INTERNAL', message: '서버 오류' }, { status: 500 })
          : HttpResponse.json({ date: String(params.date), text: '배포는 내일' }),
      ),
    );
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.type(memo, '배포는 내일');
    await user.tab();
    expect(await screen.findByRole('alert')).toHaveTextContent('메모를 저장하지 못했습니다');
    expect(memo).toHaveValue('배포는 내일');

    // When
    isDown = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  test('친 글을 잃지 않도록 저장에 실패한 뒤 날짜를 옮겼다 돌아와도 친 글과 안내가 남고 다시 시도로 저장한다', async () => {
    // Given
    const user = userEvent.setup();
    let isDown = true;
    const saved: string[] = [];
    serveToday({ memosByDate: { '2026-10-25': '아침에 적은 글' } });
    server.use(
      http.put('/api/daily-memos/:date', async ({ params, request }) => {
        if (isDown) {
          return HttpResponse.json({ code: 'INTERNAL', message: '서버 오류' }, { status: 500 });
        }
        const { text } = saveDailyMemoRequestSchema.parse(await request.json());
        saved.push(text);
        return HttpResponse.json({ date: String(params.date), text });
      }),
    );
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), ' 더 침');
    await user.tab();
    await screen.findByRole('alert');

    // When
    await user.click(screen.getByRole('button', { name: '← 어제' }));
    await screen.findByText('10월 24일 (토)');
    await user.click(screen.getByRole('button', { name: '내일 →' }));

    // Then
    expect(await screen.findByRole('textbox', { name: '메모' })).toHaveValue(
      '아침에 적은 글 더 침',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('메모를 저장하지 못했습니다');
    isDown = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => {
      expect(saved).toEqual(['아침에 적은 글 더 침']);
    });
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  test('저장되지 않은 글이 남지 않도록 실패한 뒤 입력칸에 들어갔다 나가기만 해도 다시 저장을 시도한다', async () => {
    // Given
    const user = userEvent.setup();
    let requestCount = 0;
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', () => {
        requestCount += 1;
        return HttpResponse.json({ code: 'INTERNAL', message: '서버 오류' }, { status: 500 });
      }),
    );
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.type(memo, '배포는 내일');
    await user.tab();
    await screen.findByRole('alert');
    expect(requestCount).toBe(1);

    // When
    await user.click(memo);
    await user.tab();

    // Then
    await waitFor(() => {
      expect(requestCount).toBe(2);
    });
  });

  test('옛 글로 새 글을 덮지 않도록 저장이 끝나기 전에 날짜를 옮겼다 돌아와도 방금 친 글을 보인다', async () => {
    // Given: 저장 응답을 잡아 둠
    const user = userEvent.setup();
    const gate = createResponseGate();
    serveToday({ memosByDate: { '2026-10-25': '아침에 적은 글' } });
    server.use(
      http.put('/api/daily-memos/:date', async ({ params, request }) => {
        await gate.wait();
        return HttpResponse.json({
          date: String(params.date),
          ...saveDailyMemoRequestSchema.parse(await request.json()),
        });
      }),
    );
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), ' 더 침');

    // When
    await user.click(screen.getByRole('button', { name: '← 어제' }));
    await screen.findByText('10월 24일 (토)');
    await user.click(screen.getByRole('button', { name: '내일 →' }));

    // Then
    expect(await screen.findByRole('textbox', { name: '메모' })).toHaveValue(
      '아침에 적은 글 더 침',
    );
    gate.release();
  });

  test('저장되지 않은 것을 놓치지 않도록 화면을 떠난 뒤 저장에 실패해도 어느 날의 메모인지와 함께 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', () =>
        HttpResponse.json({ code: 'INTERNAL', message: '서버 오류' }, { status: 500 }),
      ),
    );
    const { router } = renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When: 입력칸에서 나가지 않고 주소만 바뀐 뒤, 기다리던 저장이 실패함
    await act(() => router.navigate('/week'));

    // Then
    expect(await screen.findByText('10/25 메모를 저장하지 못했습니다')).toBeInTheDocument();
  });

  test('한 화면에서 읽을 분량으로 묶기 위해 2,000자를 넘겨 칠 수 없다', async () => {
    // Given
    serveToday();
    renderApp({ route: '/today' });

    // Then
    expect(await screen.findByRole('textbox', { name: '메모' })).toHaveAttribute(
      'maxlength',
      '2000',
    );
  });
});

describe('마크다운 복사', () => {
  test('보고에 그대로 붙여 넣도록 보는 날짜의 완료, 진행, 메모를 마크다운으로 클립보드에 넣는다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday({
      issues: ISSUES,
      milestones: MILESTONES,
      changesByDate: { '2026-10-25': TODAY_CHANGES },
      memosByDate: { '2026-10-25': '상세 개편은 메모만 남음' },
    });
    renderApp({ route: '/today' });
    await findSection('닫음');

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    expect(await screen.findByText('클립보드에 복사했습니다')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      [
        '## 10/25 일일 보고',
        '',
        '### 완료',
        '- [미지정] #25 서평 목록 정렬 고치기',
        '',
        '### 진행',
        '- [가계부 버그 수정] #26 지출 삭제 고치기',
        '',
        '### 메모',
        '상세 개편은 메모만 남음',
        '',
      ].join('\n'),
    );
  });

  test('방금 친 글도 보고에 들어가도록 저장 전의 메모를 복사한다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', ({ params }) =>
        HttpResponse.json({ date: String(params.date), text: '배포는 내일' }),
      ),
    );
    renderApp({ route: '/today' });
    await user.type(await screen.findByRole('textbox', { name: '메모' }), '배포는 내일');

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    await screen.findByText('클립보드에 복사했습니다');
    expect(await navigator.clipboard.readText()).toContain('### 메모\n배포는 내일\n');
  });

  test('복사되지 않은 것을 알 수 있도록 클립보드에 쓰지 못하면 실패를 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveToday();
    renderApp({ route: '/today' });
    await findSection('닫음');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('거부됨'));

    // When
    await user.click(screen.getByRole('button', { name: '마크다운 복사' }));

    // Then
    expect(await screen.findByText('복사하지 못했습니다')).toBeInTheDocument();
    expect(screen.queryByText('클립보드에 복사했습니다')).not.toBeInTheDocument();
  });

  test('받는 동안에는 복사할 내용이 없으므로 버튼을 누를 수 없다', async () => {
    // Given
    const gate = createResponseGate();
    serveToday();
    server.use(
      http.get('/api/issues/daily-changes', async () => {
        await gate.wait();
        return HttpResponse.json(NO_CHANGES);
      }),
    );

    // When
    renderApp({ route: '/today' });

    // Then
    expect(await screen.findByRole('button', { name: '마크다운 복사' })).toBeDisabled();
    gate.release();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '마크다운 복사' })).toBeEnabled();
    });
  });
});

describe('자정을 넘길 때', () => {
  test('치던 글이 끊기지 않도록 메모를 치는 동안 날짜가 바뀌어도 보던 날을 그대로 둔다', async () => {
    // Given: 밤 11시 59분에 열어 둠
    const user = userEvent.setup();
    vi.setSystemTime(new Date(2026, 9, 25, 23, 59));
    serveToday();
    server.use(
      http.put('/api/daily-memos/:date', ({ params }) =>
        HttpResponse.json({ date: String(params.date), text: '' }),
      ),
    );
    renderApp({ route: '/today' });
    const memo = await screen.findByRole('textbox', { name: '메모' });
    await user.type(memo, '배포는');

    // When: 자정이 지난 뒤 이어서 침
    vi.setSystemTime(new Date(2026, 9, 26, 0, 1));
    await user.type(memo, ' 내일');

    // Then
    expect(screen.getByText('10월 25일 (일)')).toBeInTheDocument();
    expect(memo).toHaveValue('배포는 내일');
    expect(memo).toHaveFocus();
  });

  test('다음 날 다시 봤을 때 어제를 오늘로 보이지 않도록 창으로 돌아오면 오늘을 새로 잡는다', async () => {
    // Given
    vi.setSystemTime(new Date(2026, 9, 25, 23, 59));
    serveToday();
    renderApp({ route: '/today' });
    expect(await screen.findByText('10월 25일 (일)')).toBeInTheDocument();

    // When
    vi.setSystemTime(new Date(2026, 9, 26, 9));
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    // Then
    expect(await screen.findByText('10월 26일 (월)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '내일 →' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('받지 못했을 때', () => {
  test('일부만 그려 잘못 읽지 않도록 하루 변화를 받지 못하면 안내를 보이고 다시 시도하면 그린다', async () => {
    // Given
    const user = userEvent.setup();
    let isDown = true;
    serveToday();
    server.use(
      http.get('/api/issues/daily-changes', () =>
        isDown ? HttpResponse.error() : HttpResponse.json(NO_CHANGES),
      ),
    );
    renderApp({ route: '/today' });
    const notice = await screen.findByText('오늘을 불러오지 못했습니다');
    expect(notice).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '← 어제' })).toBeInTheDocument();

    // When
    isDown = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await findSection('닫음')).toBeInTheDocument();
  });
});
