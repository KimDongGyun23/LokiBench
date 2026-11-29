import {
  type CreateIssueRequest,
  issueSchema,
  type UpdateIssueRequest,
} from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

import { issueQueries } from './query-options';

// 이슈 수정에 넘길 값
interface UpdateIssueVariables {
  issueId: number;
  request: UpdateIssueRequest;
}

// 이슈 상태 되돌리기에 넘길 값
interface UndoIssueStatusVariables {
  issueId: number;
  version: number;
}

/**
 * 이슈 변경 설정 모음
 *
 * - 변경에 성공하면 이슈 조회를 다시 받아 서버와 맞춘다
 * - 결과를 어떻게 알릴지는 부르는 화면이 `mutate`의 둘째 인자로 덧붙여 정한다
 */
export const issueMutations = {
  // 이슈를 추가함
  create: () =>
    mutationOptions({
      mutationFn: (request: CreateIssueRequest) =>
        apiRequest('/issues', issueSchema, { method: 'POST', body: JSON.stringify(request) }),
      onSuccess: (_issue, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),

  // 이슈의 일부 값을 바꿈 (내가 본 version이 서버와 다르면 서버가 거절함)
  update: () =>
    mutationOptions({
      mutationFn: ({ issueId, request }: UpdateIssueVariables) =>
        apiRequest(`/issues/${issueId}`, issueSchema, {
          method: 'PATCH',
          body: JSON.stringify(request),
        }),
      onSuccess: (_issue, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),

  // 방금 바꾼 이슈 상태를 되돌림
  undoStatus: () =>
    mutationOptions({
      mutationFn: ({ issueId, version }: UndoIssueStatusVariables) =>
        apiRequest(`/issues/${issueId}/undo-status`, issueSchema, {
          method: 'POST',
          body: JSON.stringify({ version }),
        }),
      onSuccess: (_issue, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),
};
