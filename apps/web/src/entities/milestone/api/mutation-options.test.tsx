import type { Milestone } from '@lokibench/shared/contracts';
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';

import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { createQueryClient } from '@/shared/api/query-client';
import { server } from '@/test/server';

import { milestoneMutations } from './mutation-options';
import { milestoneQueries } from './query-options';

// 독서 기록 프로젝트
const PROJECT_ID = 1;

/**
 * 서버가 준 값을 화면이 받은 모양으로 바꾼다. (시각이 Date)
 */
function received(items: Milestone[]) {
  return items.map((item) => toMilestone(item));
}

const REVIEWS: Milestone = {
  id: 7,
  projectId: PROJECT_ID,
  title: '별점과 서평',
  startDate: null,
  due: '2026-12-20',
  background: '',
  solution: '',
  expectedEffect: '',
  memo: '',
  createdAt: '2026-11-01T00:00:00.000Z',
  closedAt: null,
};

// 서버가 들고 있는 마일스톤
let serverMilestones: Milestone[] = [];

beforeEach(() => {
  // Given: 서버에 열린 마일스톤이 하나 있음
  serverMilestones = [REVIEWS];
  server.use(http.get('/api/milestones', () => HttpResponse.json(serverMilestones)));
});

/**
 * 마일스톤 목록과 마일스톤 변경을 같은 조회 캐시 위에 올리고, 목록을 받을 때까지 기다린다.
 */
async function renderMilestoneHooks() {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({
      milestones: useQuery(milestoneQueries.list(PROJECT_ID)),
      create: useMutation(milestoneMutations.create()),
      close: useMutation(milestoneMutations.close()),
      remove: useMutation(milestoneMutations.remove()),
    }),
    { wrapper },
  );
  await waitFor(() => {
    expect(result.current.milestones.data).toHaveLength(1);
  });

  return result;
}

describe('마일스톤 변경', () => {
  test('새 마일스톤이 목록에 보이도록 만들기에 성공하면 마일스톤 목록을 다시 받는다', async () => {
    // Given
    const created: Milestone = { ...REVIEWS, id: 8, title: '12월 버그 수정', due: null };
    server.use(
      http.post('/api/milestones', () => {
        serverMilestones = [REVIEWS, created];
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    const result = await renderMilestoneHooks();

    // When
    await act(() =>
      result.current.create.mutateAsync({
        projectId: PROJECT_ID,
        title: created.title,
        startDate: null,
        due: null,
        background: '',
        solution: '',
        expectedEffect: '',
        memo: '',
      }),
    );

    // Then
    await waitFor(() => {
      expect(result.current.milestones.data).toEqual(received([REVIEWS, created]));
    });
  });

  test('닫힌 묶음으로 옮겨 보이도록 닫기에 성공하면 마일스톤 목록을 다시 받는다', async () => {
    // Given
    const closed: Milestone = { ...REVIEWS, closedAt: '2026-11-29T00:00:00.000Z' };
    server.use(
      http.post('/api/milestones/7/close', () => {
        serverMilestones = [closed];
        return HttpResponse.json(closed);
      }),
    );
    const result = await renderMilestoneHooks();

    // When
    await act(() => result.current.close.mutateAsync(REVIEWS.id));

    // Then
    await waitFor(() => {
      expect(result.current.milestones.data).toEqual(received([closed]));
    });
  });

  test('지운 마일스톤이 목록에서 빠지도록 삭제에 성공하면 마일스톤 목록을 다시 받는다', async () => {
    // Given
    server.use(
      http.delete('/api/milestones/7', () => {
        serverMilestones = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const result = await renderMilestoneHooks();

    // When
    await act(() => result.current.remove.mutateAsync(REVIEWS.id));

    // Then
    await waitFor(() => {
      expect(result.current.milestones.data).toEqual(received([]));
    });
  });
});
