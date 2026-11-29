import {
  type CreateMilestoneRequest,
  milestoneSchema,
  type UpdateMilestoneRequest,
} from '@lokibench/shared/contracts';
import { mutationOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { apiRequest } from '@/lib/api-client';

import { milestoneQueries } from './query-options';

// 마일스톤 수정에 넘길 값
interface UpdateMilestoneVariables {
  milestoneId: number;
  request: UpdateMilestoneRequest;
}

/**
 * 마일스톤 조회를 다시 받게 한다.
 */
function invalidateMilestones(client: QueryClient) {
  return client.invalidateQueries({ queryKey: milestoneQueries.all() });
}

// 마일스톤 상태를 바꾸는 요청에 넘길 값
interface PostMilestoneActionParams {
  milestoneId: number;
  action: 'close' | 'reopen' | 'restore';
}

/**
 * 마일스톤 하나에 상태를 바꾸는 요청(닫기, 다시 열기, 복원)을 보낸다.
 *
 * @param params.milestoneId 바꿀 마일스톤 id
 * @param params.action 경로 끝의 동작 이름
 * @returns 바뀐 뒤의 마일스톤
 */
function postMilestoneAction({ milestoneId, action }: PostMilestoneActionParams) {
  return apiRequest(`/milestones/${milestoneId}/${action}`, milestoneSchema, { method: 'POST' });
}

/**
 * 마일스톤 변경 설정 모음
 *
 * - 변경에 성공하면 마일스톤 조회를 다시 받아 서버와 맞춘다
 * - 삭제와 복원은 든 이슈의 마일스톤도 바뀌지만, 이슈 조회는 다른 도메인이라 부르는 화면이 함께 다시 받는다
 * - 결과를 어떻게 알릴지는 부르는 화면이 `mutate`의 둘째 인자로 덧붙여 정한다
 */
export const milestoneMutations = {
  // 마일스톤을 만듦
  create: () =>
    mutationOptions({
      mutationFn: (request: CreateMilestoneRequest) =>
        apiRequest('/milestones', milestoneSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        }),
      onSuccess: (_milestone, _request, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),

  // 마일스톤의 제목, 기간, 글을 한꺼번에 바꿈
  update: () =>
    mutationOptions({
      mutationFn: ({ milestoneId, request }: UpdateMilestoneVariables) =>
        apiRequest(`/milestones/${milestoneId}`, milestoneSchema, {
          method: 'PUT',
          body: JSON.stringify(request),
        }),
      onSuccess: (_milestone, _variables, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),

  // 마일스톤을 닫음 (열린 이슈가 있으면 서버가 거절함)
  close: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) => postMilestoneAction({ milestoneId, action: 'close' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),

  // 닫힌 마일스톤을 다시 엶
  reopen: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) => postMilestoneAction({ milestoneId, action: 'reopen' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),

  // 마일스톤을 지움 (이슈가 있으면 서버가 거절함)
  remove: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) =>
        apiRequest(`/milestones/${milestoneId}`, z.undefined(), { method: 'DELETE' }),
      onSuccess: (_result, _milestoneId, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),

  // 지운 마일스톤을 되살림 (삭제 토스트의 되돌리기)
  restore: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) => postMilestoneAction({ milestoneId, action: 'restore' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        invalidateMilestones(client),
    }),
};
