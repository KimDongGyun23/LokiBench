import { dailyMemoSchema } from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api/api-client';

import { dailyMemoQueries } from './query-options';

// 메모 저장에 넘길 값 (date는 YYYY-MM-DD, text는 메모 전체)
interface SaveDailyMemoVariables {
  date: string;
  text: string;
}

// 그날 메모 변경 설정 모음
export const dailyMemoMutations = {
  // 저장 기록을 찾는 키 (아직 저장되지 않은 글을 화면이 다시 꺼내 볼 때 씀)
  saveKey: () => ['daily-memos', 'save'] as const,
  save: () =>
    mutationOptions({
      mutationKey: dailyMemoMutations.saveKey(),
      // 자동 저장이 겹쳐도 보낸 순서대로 하나씩 보내서, 먼저 보낸 글이 늦게 도착해 새 글을 덮지 않게 함
      scope: { id: 'daily-memo' },
      mutationFn: ({ date, text }: SaveDailyMemoVariables) =>
        apiRequest(`/daily-memos/${date}`, dailyMemoSchema, {
          method: 'PUT',
          body: JSON.stringify({ text }),
        }),
      // 받고 있던 조회의 옛 글이 저장 뒤에 도착해 캐시를 덮지 않게 끊음
      onMutate: ({ date }, { client }) =>
        client.cancelQueries({ queryKey: dailyMemoQueries.detail(date).queryKey }),
      // 다시 받으면 그 사이 친 글이 덮일 수 있어 응답으로 캐시만 바꿈
      onSuccess: (memo, _variables, _onMutateResult, { client }) => {
        client.setQueryData(dailyMemoQueries.detail(memo.date).queryKey, memo);
      },
    }),
};
