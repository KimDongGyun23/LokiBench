import {
  type CreateIssueRequest,
  issueSchema,
  type UpdateIssueRequest,
} from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api/api-client';

import { issueQueries } from './query-options';

// 이슈 수정에 넘길 값
interface UpdateIssueVariables {
  issueId: number;
  request: UpdateIssueRequest;
}

// 이슈 변경 설정 모음
export const issueMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (request: CreateIssueRequest) =>
        apiRequest('/issues', issueSchema, { method: 'POST', body: JSON.stringify(request) }),
      onSuccess: (_issue, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),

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
};
