import type { Issue } from '@lokibench/shared/contracts';
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/lib/query-client';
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
  version: 1,
  createdAt: '2026-11-01T00:00:00.000Z',
  closedAt: null,
};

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
      undoStatus: useMutation(issueMutations.undoStatus()),
    }),
    { wrapper },
  );
  await waitFor(() => {
    expect(result.current.issues.data).toHaveLength(1);
  });

  return result;
}

describe('이슈 변경', () => {
  test('바뀐 상태가 목록에 보이도록 수정에 성공하면 이슈 목록을 다시 받는다', async () => {
    // Given
    const started: Issue = { ...ISSUE, status: 'IN_PROGRESS', version: 2 };
    server.use(
      http.patch('/api/issues/4', () => {
        serverIssues = [started];
        return HttpResponse.json(started);
      }),
    );
    const result = await renderIssueHooks();

    // When
    await act(() =>
      result.current.update.mutateAsync({
        issueId: ISSUE.id,
        request: { version: 1, status: 'IN_PROGRESS' },
      }),
    );

    // Then
    await waitFor(() => {
      expect(result.current.issues.data).toEqual([started]);
    });
  });

  test('되돌린 상태가 목록에 보이도록 상태 되돌리기에 성공하면 이슈 목록을 다시 받는다', async () => {
    // Given: 서버에서는 이미 진행 중으로 바뀌어 있음
    const started: Issue = { ...ISSUE, status: 'IN_PROGRESS', version: 2 };
    const undone: Issue = { ...ISSUE, version: 3 };
    serverIssues = [started];
    server.use(
      http.post('/api/issues/4/undo-status', () => {
        serverIssues = [undone];
        return HttpResponse.json(undone);
      }),
    );
    const result = await renderIssueHooks();

    // When
    await act(() => result.current.undoStatus.mutateAsync({ issueId: ISSUE.id, version: 2 }));

    // Then
    await waitFor(() => {
      expect(result.current.issues.data).toEqual([undone]);
    });
  });
});
