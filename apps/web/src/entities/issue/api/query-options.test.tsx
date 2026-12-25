import type { Issue as IssueResponse } from '@lokibench/shared/contracts';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api/query-client';
import { server } from '@/test/server';

import { issueQueries } from './query-options';

// 서버가 주는 가계부 이슈
const RESPONSE: IssueResponse = {
  id: 4,
  projectId: 2,
  number: 1,
  title: '카드 내역 옮기기',
  due: null,
  milestoneId: null,
  status: 'TODO',
  statusChangedAt: '2026-11-01T00:00:00.000Z',
  createdAt: '2026-11-01T00:00:00.000Z',
  closedAt: null,
};

describe('이슈 목록 조회', () => {
  test('바뀐 것이 없을 때 화면을 다시 그리지 않도록 다시 받은 목록이 같으면 앞서 준 목록을 그대로 준다', async () => {
    // Given
    server.use(http.get('/api/issues', () => HttpResponse.json([RESPONSE])));
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result, rerender } = renderHook(() => useQuery(issueQueries.list(2)), { wrapper });
    await waitFor(() => {
      expect(result.current.data).toHaveLength(1);
    });
    const firstIssues = result.current.data;

    // When: 같은 목록을 다시 받고, 화면도 한 번 더 그림
    await act(() => result.current.refetch());
    rerender();

    // Then
    expect(firstIssues?.[0]?.createdAt).toBeInstanceOf(Date);
    expect(result.current.data).toBe(firstIssues);
  });
});
