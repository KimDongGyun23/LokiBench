import { type Milestone as MilestoneResponse, milestoneSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { apiRequest } from '@/shared/api/api-client';

// 캐시에는 서버가 준 문자열을 그대로 두고 화면이 꺼낼 때 바꿈 (함수를 밖에 두어야 캐시가 그대로일 때 다시 바꾸지 않음)
const selectMilestones = (responses: MilestoneResponse[]) => responses.map(toMilestone);

// 마일스톤 조회 설정 모음
export const milestoneQueries = {
  all: () => ['milestones'] as const,
  lists: () => [...milestoneQueries.all(), 'list'] as const,
  listAll: () =>
    queryOptions({
      queryKey: milestoneQueries.lists(),
      queryFn: () => apiRequest('/milestones', z.array(milestoneSchema)),
      select: selectMilestones,
    }),
  list: (projectId: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.lists(), projectId],
      queryFn: () => apiRequest(`/milestones?projectId=${projectId}`, z.array(milestoneSchema)),
      select: selectMilestones,
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: [...milestoneQueries.all(), 'detail', id],
      queryFn: () => apiRequest(`/milestones/${id}`, milestoneSchema),
      select: toMilestone,
    }),
};
