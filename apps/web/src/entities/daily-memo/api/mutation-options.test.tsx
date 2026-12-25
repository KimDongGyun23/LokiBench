import { saveDailyMemoRequestSchema } from '@lokibench/shared/contracts';
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api/query-client';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

import { dailyMemoMutations } from './mutation-options';
import { dailyMemoQueries } from './query-options';

const DATE = '2026-10-25';

// 조회와 저장을 함께 쓰는 화면을 흉내 냄
function renderMemo() {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => ({
      memo: useQuery(dailyMemoQueries.detail(DATE)),
      save: useMutation(dailyMemoMutations.save()),
    }),
    { wrapper },
  );
}

describe('그날 메모 저장', () => {
  test('치는 중인 글을 덮지 않도록 저장한 뒤 다시 받지 않고 응답으로 그 날짜의 메모를 바꾼다', async () => {
    // Given
    let readCount = 0;
    server.use(
      http.get(`/api/daily-memos/${DATE}`, () => {
        readCount += 1;
        return HttpResponse.json({ date: DATE, text: '' });
      }),
      http.put(`/api/daily-memos/${DATE}`, async ({ request }) =>
        HttpResponse.json({
          date: DATE,
          ...saveDailyMemoRequestSchema.parse(await request.json()),
        }),
      ),
    );
    const { result } = renderMemo();
    await waitFor(() => {
      expect(result.current.memo.data).toEqual({ date: DATE, text: '' });
    });

    // When
    await act(() => result.current.save.mutateAsync({ date: DATE, text: '책장 정리는 내일' }));

    // Then
    expect(result.current.memo.data).toEqual({ date: DATE, text: '책장 정리는 내일' });
    expect(readCount).toBe(1);
  });

  test('먼저 보낸 글이 늦게 도착해 새 글을 덮지 않도록 저장을 보낸 순서대로 하나씩 보낸다', async () => {
    // Given: 첫 저장의 응답을 잡아 둠
    const gate = createResponseGate();
    const received: string[] = [];
    server.use(
      http.get(`/api/daily-memos/${DATE}`, () => HttpResponse.json({ date: DATE, text: '' })),
      http.put(`/api/daily-memos/${DATE}`, async ({ request }) => {
        const { text } = saveDailyMemoRequestSchema.parse(await request.json());
        received.push(text);
        if (received.length === 1) await gate.wait();
        return HttpResponse.json({ date: DATE, text });
      }),
    );
    const { result } = renderMemo();
    await waitFor(() => {
      expect(result.current.memo.isSuccess).toBe(true);
    });

    // When: 첫 저장이 끝나기 전에 한 번 더 저장함
    act(() => {
      result.current.save.mutate({ date: DATE, text: '첫 글' });
      result.current.save.mutate({ date: DATE, text: '고친 글' });
    });
    await waitFor(() => {
      expect(received).toEqual(['첫 글']);
    });
    gate.release();

    // Then
    await waitFor(() => {
      expect(received).toEqual(['첫 글', '고친 글']);
    });
    await waitFor(() => {
      expect(result.current.memo.data?.text).toBe('고친 글');
    });
  });

  test('늦게 도착한 옛 글이 저장한 글을 덮지 않도록 저장을 보낼 때 받고 있던 그 날짜의 조회를 끊는다', async () => {
    // Given: 조회 응답을 잡아 둠
    const gate = createResponseGate();
    server.use(
      http.get(`/api/daily-memos/${DATE}`, async () => {
        await gate.wait();
        return HttpResponse.json({ date: DATE, text: '옛 글' });
      }),
      http.put(`/api/daily-memos/${DATE}`, async ({ request }) =>
        HttpResponse.json({
          date: DATE,
          ...saveDailyMemoRequestSchema.parse(await request.json()),
        }),
      ),
    );
    const { result } = renderMemo();

    // When: 조회가 끝나기 전에 저장이 먼저 끝나고, 그 뒤에 조회 응답이 도착함
    await act(() => result.current.save.mutateAsync({ date: DATE, text: '새 글' }));
    gate.release();
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Then
    expect(result.current.memo.data).toEqual({ date: DATE, text: '새 글' });
  });
});
