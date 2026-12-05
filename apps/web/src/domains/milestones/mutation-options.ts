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

// 마일스톤 상태를 바꾸는 요청에 넘길 값
interface PostMilestoneActionParams {
  milestoneId: number;
  action: 'close' | 'reopen';
}

/**
 * 마일스톤 하나에 상태를 바꾸는 요청(닫기, 다시 열기)을 보낸다.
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
 * - 변경에 성공하면 바뀐 마일스톤 조회만 다시 받아 서버와 맞춘다 (만들기와 삭제는 목록만)
 * - 이슈가 있으면 지울 수 없어서 삭제로 이슈가 바뀌지 않는다 (이슈 조회는 다시 받지 않음)
 * - 결과를 어떻게 알릴지는 부르는 화면이 정한다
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
      // 새 마일스톤은 아직 상세가 없어 목록만 바뀜
      onSuccess: (_milestone, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.lists() }),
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
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  // 마일스톤을 닫음 (열린 이슈가 있으면 서버가 거절함)
  close: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) => postMilestoneAction({ milestoneId, action: 'close' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  // 닫힌 마일스톤을 다시 엶
  reopen: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) => postMilestoneAction({ milestoneId, action: 'reopen' }),
      onSuccess: (_milestone, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.all() }),
    }),

  // 마일스톤을 지움 (이슈가 있으면 서버가 거절함)
  remove: () =>
    mutationOptions({
      mutationFn: (milestoneId: number) =>
        apiRequest(`/milestones/${milestoneId}`, z.undefined(), { method: 'DELETE' }),
      // 지우면 바뀌는 것은 목록뿐 (지운 마일스톤의 상세를 다시 받으면 404로 실패함)
      onSuccess: (_result, _milestoneId, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: milestoneQueries.lists() }),
    }),
};
