import { type CreateIssueRequest, type UpdateIssueRequest } from '@lokibench/shared/contracts';
import { issueSchema } from '@lokibench/shared/contracts';
import { type MutationKey, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { toIssue } from '@/entities/issue/lib/to-issue';
import type { Issue } from '@/entities/issue/model/schema';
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
  request: Pick<Issue, 'status' | 'milestoneId'>;
}

// 이동이 실패했을 때 돌아갈 카드 자리 (캐시에 다시 넣을 값이라 시각이 서버가 준 문자열 모양)
const placeSchema = issueSchema.pick({ status: true, milestoneId: true, statusChangedAt: true });
type Place = z.infer<typeof placeSchema>;

// 아직 끝나지 않은 이동에서 읽는 카드 id와, 그 이동이 기억한 처음 자리
const pendingMoveSchema = z.object({ issue: z.object({ id: z.number() }) });
const moveContextSchema = z.object({ original: placeSchema });

// 끝나지 않은 이동을 찾을 캐시와 카드
interface FindPendingMovesParams {
  client: QueryClient;
  mutationKey: MutationKey | undefined;
  issueId: number;
}

/**
 * 같은 카드의 아직 끝나지 않은 이동을 시작한 순서대로 찾는다 (부른 이동 자신도 들어 있음).
 */
function findPendingMoves({ client, mutationKey, issueId }: FindPendingMovesParams) {
  return client
    .getMutationCache()
    .findAll({ mutationKey, status: 'pending' })
    .filter(
      (mutation) =>
        pendingMoveSchema.safeParse(mutation.state.variables).data?.issue.id === issueId,
    );
}

// 이슈 변경 설정 모음
export const issueMutations = {
  create: () =>
    mutationOptions({
      mutationFn: async (request: CreateIssueRequest) => {
        const response = await apiRequest('/issues', issueSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        });
        return toIssue(response);
      },
      onSuccess: (_issue, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),

  update: () =>
    mutationOptions({
      mutationFn: async ({ issueId, request }: UpdateIssueVariables) => {
        const response = await apiRequest(`/issues/${issueId}`, issueSchema, {
          method: 'PATCH',
          body: JSON.stringify(request),
        });
        return toIssue(response);
      },
      onSuccess: (_issue, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: issueQueries.all() }),
    }),

  move: () =>
    mutationOptions({
      mutationKey: [...issueQueries.all(), 'move'],
      mutationFn: async ({ issue, request }: MoveIssueVariables) => {
        const response = await apiRequest(`/issues/${issue.id}`, issueSchema, {
          method: 'PATCH',
          body: JSON.stringify(request),
        });
        return toIssue(response);
      },
      // 옮긴 자리를 바로 그리고, 먼저 시작한 목록 받기가 예전 자리로 덮지 않게 멈춤
      onMutate: async (
        { issue, request },
        { client, mutationKey },
      ): Promise<{ original: Place }> => {
        // 같은 카드를 다시 옮겼으면 앞 이동이 기억한 처음 자리(서버가 아는 자리)를 이어받음
        const earlierOriginal = findPendingMoves({ client, mutationKey, issueId: issue.id })
          .map((mutation) => moveContextSchema.safeParse(mutation.state.context).data?.original)
          .find((original) => original !== undefined);
        const { status, milestoneId } = issue;
        const statusChangedAt = issue.statusChangedAt.toISOString();
        const original = earlierOriginal ?? { status, milestoneId, statusChangedAt };

        const { queryKey } = issueQueries.list(issue.projectId);
        await client.cancelQueries({ queryKey });

        // 상태가 바뀔 때만 바뀐 시각을 지금으로 바꿔 새 열 맨 아래에 그림 (레인만 옮기면 제자리)
        const movedAt =
          issue.status === request.status ? statusChangedAt : new Date().toISOString();

        client.setQueryData(queryKey, (issues) =>
          issues?.map((item) =>
            item.id === issue.id ? { ...item, ...request, statusChangedAt: movedAt } : item,
          ),
        );
        return { original };
      },
      // 서버가 응답하지 않으면 다시 받기도 실패하므로 옮긴 카드 하나만 먼저 처음 자리로 돌림
      // 같은 카드의 뒤 이동이 남아 있으면 그 이동의 자리를 지키고, 마지막 이동이 실패할 때 돌림
      onError: (_error, { issue }, onMutateResult, { client, mutationKey }) => {
        if (findPendingMoves({ client, mutationKey, issueId: issue.id }).length > 1) return;

        const original = onMutateResult?.original;
        if (original === undefined) return;
        client.setQueryData(issueQueries.list(issue.projectId).queryKey, (issues) =>
          issues?.map((item) => (item.id === issue.id ? { ...item, ...original } : item)),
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
