import { dailyMemoSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api/api-client';

// 그날 메모 조회 설정 모음 (date는 YYYY-MM-DD)
export const dailyMemoQueries = {
  all: () => ['daily-memos'] as const,
  detail: (date: string) =>
    queryOptions({
      queryKey: [...dailyMemoQueries.all(), date],
      queryFn: () => apiRequest(`/daily-memos/${date}`, dailyMemoSchema),
    }),
};
