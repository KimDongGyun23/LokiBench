import { dailyMemoSchema } from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api/api-client';
import { dayjs } from '@/shared/lib/dayjs';
import { notify } from '@/shared/ui/toast/notify';

import { dailyMemoQueries } from './query-options';

// 그날 메모 변경 설정 모음 (date는 YYYY-MM-DD)
export const dailyMemoMutations = {
  // 그 날짜의 저장 기록을 찾는 키 (아직 저장되지 않은 글을 화면이 다시 꺼내 볼 때 씀)
  saveKey: (date: string) => ['daily-memos', 'save', date] as const,
  save: (date: string) =>
    mutationOptions({
      mutationKey: dailyMemoMutations.saveKey(date),
      // 자동 저장이 겹쳐도 보낸 순서대로 하나씩 보내서, 먼저 보낸 글이 늦게 도착해 새 글을 덮지 않게 함
      scope: { id: 'daily-memo' },
      // text는 메모 전체
      mutationFn: (text: string) =>
        apiRequest(`/daily-memos/${date}`, dailyMemoSchema, {
          method: 'PUT',
          body: JSON.stringify({ text }),
        }),
      // 받고 있던 조회의 옛 글이 저장 뒤에 도착해 캐시를 덮지 않게 끊음
      onMutate: (_text, { client }) =>
        client.cancelQueries({ queryKey: dailyMemoQueries.detail(date).queryKey }),
      // 다시 받으면 그 사이 친 글이 덮일 수 있어 응답으로 캐시만 바꿈
      onSuccess: (memo, _text, _onMutateResult, { client }) => {
        client.setQueryData(dailyMemoQueries.detail(date).queryKey, memo);
      },
      // 입력칸이 화면에서 사라진 뒤에 실패해도 알 수 있도록 여기서 알림
      onError: () => {
        notify.error(`${dayjs(date).format('M/D')} 메모를 저장하지 못했습니다`, {
          duration: 'long',
        });
      },
    }),
};
