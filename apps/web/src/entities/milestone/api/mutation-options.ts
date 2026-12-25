import {
  type CreateMilestoneRequest,
  type UpdateMilestoneRequest,
} from '@lokibench/shared/contracts';
import { milestoneSchema } from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { apiRequest } from '@/shared/api/api-client';

import { milestoneQueries } from './query-options';

// 마일스톤 수정에 넘길 값
interface UpdateMilestoneVariables {
  milestoneId: number;
  request: UpdateMilestoneRequest;
}

// 마일스톤 변경 설정 모음
export const milestoneMutations = {
  create: () =>
    mutationOptions({
      mutationFn: async (request: CreateMilestoneRequest) => {
        const response = await apiRequest('/milestones', milestoneSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        });
        return toMilestone(response);
      },
      onSuccess: (_milestone, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.lists() }),
    }),

  update: () =>
    mutationOptions({
      mutationFn: async ({ milestoneId, request }: UpdateMilestoneVariables) => {
        const response = await apiRequest(`/milestones/${milestoneId}`, milestoneSchema, {
          method: 'PUT',
          body: JSON.stringify(request),
        });
        return toMilestone(response);
      },
      onSuccess: (_milestone, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  close: () =>
    mutationOptions({
      mutationFn: async (milestoneId: number) => {
        const response = await apiRequest(`/milestones/${milestoneId}/close`, milestoneSchema, {
          method: 'POST',
        });
        return toMilestone(response);
      },
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  reopen: () =>
    mutationOptions({
      mutationFn: async (milestoneId: number) => {
        const response = await apiRequest(`/milestones/${milestoneId}/reopen`, milestoneSchema, {
          method: 'POST',
        });
        return toMilestone(response);
      },
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  remove: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) =>
        apiRequest(`/milestones/${milestoneId}`, z.undefined(), { method: 'DELETE' }),
      onSuccess: (_result, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.lists() }),
    }),
};
