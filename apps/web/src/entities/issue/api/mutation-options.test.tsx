import type { Issue } from '@lokibench/shared/contracts';
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { toIssue } from '@/entities/issue/lib/to-issue';
import { createQueryClient } from '@/shared/api/query-client';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

import { issueMutations } from './mutation-options';
import { issueQueries } from './query-options';

// 가계부 프로젝트
const PROJECT_ID = 2;

const ISSUE: Issue = {
  id: 4,
  projectId: PROJECT_ID,
  number: 1,
  title: '카드 내역 옮기기',
  due: null,
  milestoneId: null,
  status: 'TODO',
  statusChangedAt: '2026-11-01T00:00:00.000Z',
  createdAt: '2026-11-01T00:00:00.000Z',
  closedAt: null,
};

/**
 * 서버가 준 값을 화면이 받은 모양으로 바꾼다. (시각이 Date)
 */
function received(items: Issue[]) {
  return items.map((item) => toIssue(item));
}

// 화면이 받은 뒤의 같은 이슈 (시각이 Date)
const CARD = toIssue(ISSUE);

// 서버가 들고 있는 이슈
let serverIssues: Issue[] = [];

beforeEach(() => {
  // Given: 서버에 할 일 이슈가 하나 있음
  serverIssues = [ISSUE];
  server.use(http.get('/api/issues', () => HttpResponse.json(serverIssues)));
});

/**
 * 이슈 목록과 이슈 변경을 같은 조회 캐시 위에 올리고, 목록을 받을 때까지 기다린다.
 */
async function renderIssueHooks() {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({
      issues: useQuery(issueQueries.list(PROJECT_ID)),
      update: useMutation(issueMutations.update()),
      move: useMutation(issueMutations.move()),
    }),
    { wrapper },
  );
  await waitFor(() => {
    expect(result.current.issues.data).toHaveLength(serverIssues.length);
  });

  return { result, queryClient };
}

describe('이슈 변경', () => {
  test('바뀐 상태가 목록에 보이도록 수정에 성공하면 이슈 목록을 다시 받는다', async () => {
    // Given
    const started: Issue = { ...ISSUE, status: 'IN_PROGRESS' };
    server.use(
      http.patch('/api/issues/4', () => {
        serverIssues = [started];
        return HttpResponse.json(started);
      }),
    );
    const { result } = await renderIssueHooks();

    // When
    await act(() =>
      result.current.update.mutateAsync({
        issueId: ISSUE.id,
        request: { status: 'IN_PROGRESS' },
      }),
    );

    // Then
    await waitFor(() => {
      expect(result.current.issues.data).toEqual(received([started]));
    });
  });
});

describe('보드 이동', () => {
  // 옮기기 요청을 붙잡아 두는 문
  let moveGate = createResponseGate();

  beforeEach(() => {
    moveGate = createResponseGate();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('카드가 놓은 자리에 바로 보이도록 응답을 기다리는 동안 캐시의 이슈를 새 상태와 마일스톤으로 바꾼다', async () => {
    // Given
    server.use(
      http.patch('/api/issues/4', async () => {
        await moveGate.wait();
        return HttpResponse.json({ ...ISSUE, status: 'IN_PROGRESS', milestoneId: 7 });
      }),
    );
    const { result } = await renderIssueHooks();

    // When
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: 7 },
      });
    });

    // Then
    await waitFor(() => {
      expect(result.current.issues.data?.[0]).toMatchObject({
        status: 'IN_PROGRESS',
        milestoneId: 7,
      });
    });
    moveGate.release();
  });

  test('새 열 맨 아래에 그려지도록 상태가 바뀐 이슈는 상태가 바뀐 시각을 지금으로 바꾼다', async () => {
    // Given
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-06T03:00:00.000Z'));
    server.use(
      http.patch('/api/issues/4', async () => {
        await moveGate.wait();
        return HttpResponse.json(ISSUE);
      }),
    );
    const { result } = await renderIssueHooks();

    // When
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
    });

    // Then
    await waitFor(() => {
      expect(result.current.issues.data?.[0]?.statusChangedAt).toEqual(
        new Date('2026-12-06T03:00:00.000Z'),
      );
    });
    moveGate.release();
  });

  test('레인만 옮긴 카드가 열 안 제자리에 남도록 상태가 같으면 상태가 바뀐 시각을 그대로 둔다', async () => {
    // Given
    server.use(
      http.patch('/api/issues/4', async () => {
        await moveGate.wait();
        return HttpResponse.json(ISSUE);
      }),
    );
    const { result } = await renderIssueHooks();

    // When
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'TODO', milestoneId: 7 },
      });
    });

    // Then
    await waitFor(() => {
      expect(result.current.issues.data?.[0]?.milestoneId).toBe(7);
    });
    expect(result.current.issues.data?.[0]?.statusChangedAt).toEqual(CARD.statusChangedAt);
    moveGate.release();
  });

  test('저장되지 않은 이동이 남지 않도록 서버가 거부하면 목록을 다시 받아 서버 자리로 되돌린다', async () => {
    // Given
    server.use(
      http.patch('/api/issues/4', () =>
        HttpResponse.json(
          { code: 'ISSUE_CLOSED', message: '닫힌 이슈는 상태만 바꿀 수 있습니다.' },
          { status: 409 },
        ),
      ),
    );
    const { result } = await renderIssueHooks();

    // When
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
    });
    await waitFor(() => {
      expect(result.current.move.isError).toBe(true);
    });

    // Then
    expect(result.current.issues.data).toEqual(received([ISSUE]));
  });

  test('서버가 응답하지 않아 다시 받기도 실패해도 저장되지 않은 자리가 남지 않도록 옮긴 카드만 원래 자리로 돌린다', async () => {
    // Given: 서버에 이슈가 둘 있고, 하나를 옮기면 옮기기와 그 뒤 목록 받기가 모두 응답 없음
    const otherIssue: Issue = { ...ISSUE, id: 5, number: 2, title: '예산 정하기' };
    serverIssues = [ISSUE, otherIssue];
    const { result } = await renderIssueHooks();
    server.use(
      http.patch('/api/issues/4', () => HttpResponse.error()),
      http.get('/api/issues', () => HttpResponse.error()),
    );

    // When
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: 3 },
      });
    });
    await waitFor(() => {
      expect(result.current.move.isError).toBe(true);
    });
    await waitFor(() => {
      expect(result.current.issues.isFetching).toBe(false);
    });

    // Then
    expect(result.current.issues.data).toEqual(received([ISSUE, otherIssue]));
  });

  test('옮긴 카드가 예전 자리로 튀지 않도록 옮기기 전에 시작한 목록 다시 받기의 응답을 버린다', async () => {
    // Given: 목록 다시 받기가 예전 서버 값을 들고 붙잡혀 있음
    const refetchGate = createResponseGate();
    server.use(
      http.patch('/api/issues/4', async () => {
        await moveGate.wait();
        return HttpResponse.json({ ...ISSUE, status: 'IN_PROGRESS' });
      }),
    );
    const { result, queryClient } = await renderIssueHooks();
    server.use(
      http.get('/api/issues', async () => {
        await refetchGate.wait();
        return HttpResponse.json([ISSUE]);
      }),
    );
    void queryClient.invalidateQueries({ queryKey: issueQueries.all() });

    // When: 옮긴 뒤 다시 받기의 응답이 옮기기 응답보다 먼저 옴
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
    });
    await waitFor(() => {
      expect(result.current.issues.data?.[0]?.status).toBe('IN_PROGRESS');
    });
    refetchGate.release();

    // Then
    await waitFor(() => {
      expect(result.current.issues.isFetching).toBe(false);
    });
    expect(result.current.issues.data?.[0]?.status).toBe('IN_PROGRESS');
    moveGate.release();
  });

  test('먼저 옮긴 카드가 끝나도 뒤에 옮긴 카드가 예전 자리로 튀지 않도록 남은 옮기기가 있으면 목록을 다시 받지 않는다', async () => {
    // Given: 두 이슈를 연달아 옮기고, 서버는 아직 두 번째 이동을 모름
    const second: Issue = { ...ISSUE, id: 5, number: 2, title: '영수증 정리' };
    serverIssues = [ISSUE, second];
    const secondGate = createResponseGate();
    server.use(
      http.patch('/api/issues/4', async () => {
        await moveGate.wait();
        serverIssues = [{ ...ISSUE, status: 'IN_PROGRESS' }, second];
        return HttpResponse.json(serverIssues[0]);
      }),
      http.patch('/api/issues/5', async () => {
        await secondGate.wait();
        return HttpResponse.json({ ...second, status: 'IN_PROGRESS' });
      }),
    );
    const { result, queryClient } = await renderIssueHooks();
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
      result.current.move.mutate({
        issue: toIssue(second),
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
    });
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(2);
    });

    // When: 첫 번째 이동만 끝남
    moveGate.release();
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(1);
    });

    // Then
    expect(result.current.issues.data?.[1]?.status).toBe('IN_PROGRESS');
    secondGate.release();
  });

  test('같은 카드를 다시 옮긴 뒤 앞 이동이 실패해도 카드가 뒤 이동 자리에 남고, 둘 다 실패하면 처음 자리로 돌아간다', async () => {
    // Given: 같은 카드를 두 번 옮기고, 서버는 두 이동 모두 붙잡아 뒀다가 응답 없이 끊음
    const secondGate = createResponseGate();
    server.use(
      http.patch('/api/issues/4', async ({ request }) => {
        const { status } = z.object({ status: z.string() }).parse(await request.json());
        await (status === 'IN_REVIEW' ? secondGate : moveGate).wait();
        return HttpResponse.error();
      }),
    );
    const { result, queryClient } = await renderIssueHooks();
    server.use(http.get('/api/issues', () => HttpResponse.error()));
    act(() => {
      result.current.move.mutate({
        issue: CARD,
        request: { status: 'IN_PROGRESS', milestoneId: null },
      });
    });
    await waitFor(() => {
      expect(result.current.issues.data?.[0]?.status).toBe('IN_PROGRESS');
    });
    const movedOnce = result.current.issues.data?.[0];
    if (movedOnce === undefined) throw new Error('옮긴 카드가 캐시에 없음');
    act(() => {
      result.current.move.mutate({
        issue: movedOnce,
        request: { status: 'IN_REVIEW', milestoneId: null },
      });
    });
    await waitFor(() => {
      expect(result.current.issues.data?.[0]?.status).toBe('IN_REVIEW');
    });

    // When: 앞 이동만 실패함
    moveGate.release();
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(1);
    });

    // Then: 뒤 이동 자리에 남음
    expect(result.current.issues.data?.[0]?.status).toBe('IN_REVIEW');

    // When: 뒤 이동도 실패함
    secondGate.release();
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
    });

    // Then: 서버가 아는 처음 자리로 돌아감
    await waitFor(() => {
      expect(result.current.issues.data?.[0]).toEqual(CARD);
    });
  });
});
