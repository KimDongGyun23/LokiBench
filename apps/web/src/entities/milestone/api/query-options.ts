import { milestoneSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { apiRequest } from '@/shared/api/api-client';

// 마일스톤 조회 설정 모음
export const milestoneQueries = {
  all: () => ['milestones'] as const,
  lists: () => [...milestoneQueries.all(), 'list'] as const,
  listAll: () =>
    queryOptions({
      queryKey: milestoneQueries.lists(),
      queryFn: () => apiRequest('/milestones', z.array(milestoneSchema)),
    }),
  list: (projectId: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.lists(), projectId],
      queryFn: () => apiRequest(`/milestones?projectId=${projectId}`, z.array(milestoneSchema)),
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.all(), 'detail', id],
      queryFn: () => apiRequest(`/milestones/${id}`, milestoneSchema),
    }),
};
