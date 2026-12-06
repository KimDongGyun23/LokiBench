import {
  type CreateMilestoneRequest,
  milestoneSchema,
  type UpdateMilestoneRequest,
} from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';
import { z } from 'zod';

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
      mutationFn: (request: CreateMilestoneRequest) =>
        apiRequest('/milestones', milestoneSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        }),
      onSuccess: (_milestone, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.lists() }),
    }),

  update: () =>
    mutationOptions({
      mutationFn: ({ milestoneId, request }: UpdateMilestoneVariables) =>
        apiRequest(`/milestones/${milestoneId}`, milestoneSchema, {
          method: 'PUT',
          body: JSON.stringify(request),
        }),
      onSuccess: (_milestone, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  close: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) =>
        apiRequest(`/milestones/${milestoneId}/close`, milestoneSchema, { method: 'POST' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  reopen: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) =>
        apiRequest(`/milestones/${milestoneId}/reopen`, milestoneSchema, { method: 'POST' }),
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
