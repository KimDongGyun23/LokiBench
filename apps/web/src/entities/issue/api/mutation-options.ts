import {
  type CreateIssueRequest,
  type Issue,
  issueSchema,
  type MoveIssueRequest,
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

// 보드에서 이슈를 옮길 때 넘길 값 (옮기기 전 이슈와 옮긴 뒤 자리)
interface MoveIssueVariables {
  issue: Issue;
  request: MoveIssueRequest;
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

  move: () =>
    mutationOptions({
      mutationKey: [...issueQueries.all(), 'move'],
      mutationFn: ({ issue, request }: MoveIssueVariables) =>
        apiRequest(`/issues/${issue.id}/move`, issueSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        }),
      // 옮긴 자리를 바로 그리고, 먼저 시작한 목록 받기가 예전 자리로 덮지 않게 멈춤
      onMutate: async ({ issue, request }, { client }) => {
        const { queryKey } = issueQueries.list(issue.projectId);
        await client.cancelQueries({ queryKey });

        // 상태가 바뀔 때만 바뀐 시각을 지금으로 바꿔 새 열 맨 아래에 그림 (레인만 옮기면 제자리)
        const statusChangedAt =
          issue.status === request.status ? issue.statusChangedAt : new Date().toISOString();

        client.setQueryData(queryKey, (issues) =>
          issues?.map((item) =>
            item.id === issue.id ? { ...item, ...request, statusChangedAt } : item,
          ),
        );
      },
      // 실패한 이동도 다시 받은 서버 목록으로 되돌림
      // 남은 이동이 있을 때 다시 받으면 그 이동을 모르는 목록이 카드를 예전 자리로 돌려서, 마지막 이동이 끝날 때만 받음
      onSettled: async (_issue, _error, _variables, _onMutateResult, { client, mutationKey }) => {
        if (client.isMutating({ mutationKey }) > 1) return;
        await client.invalidateQueries({ queryKey: issueQueries.all() });
      },
    }),
};
