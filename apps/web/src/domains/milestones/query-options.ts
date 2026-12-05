import { milestoneSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { apiRequest } from '@/shared/api/api-client';

// 마일스톤 조회 설정 모음
export const milestoneQueries = {
  all: () => ['milestones'] as const,

  // 프로젝트마다의 목록 전부 (목록만 다시 받을 때 씀)
  lists: () => [...milestoneQueries.all(), 'list'] as const,

  // 프로젝트 하나의 마일스톤 목록 (열림과 닫힘을 함께 줌)
  list: (projectId: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.lists(), projectId],
      queryFn: () => apiRequest(`/milestones?projectId=${projectId}`, z.array(milestoneSchema)),
    }),

  // 마일스톤 하나
  detail: (id: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.all(), 'detail', id],
      queryFn: () => apiRequest(`/milestones/${id}`, milestoneSchema),
    }),
};
