import type { UseQueryResult } from '@tanstack/react-query';

// 실패를 판단하고 다시 받는 데 쓰는 조회 값
type FailableQuery = Pick<UseQueryResult, 'data' | 'isError' | 'isFetching' | 'refetch'>;

// 화면을 그릴 값을 받지 못한 상태
export interface QueryFailure {
  isRetrying: boolean;
  retry: () => void;
}

/**
 * 화면에 필요한 조회들의 실패 상태를 돌려준다.
 *
 * - 받은 값이 있으면 다시 받기에 실패해도 받지 못한 것으로 보지 않는다 (보던 화면을 그대로 둠)
 * - retry는 실패한 것만 다시 받는다
 *
 * @param queries 화면에 모두 있어야 하는 조회들
 * @returns 받지 못한 것이 있으면 다시 시도에 쓸 값, 없으면 null
 */
export function getQueryFailure(queries: readonly FailableQuery[]): QueryFailure | null {
  const hasUnavailableQuery = queries.some((query) => query.data === undefined && query.isError);
  if (!hasUnavailableQuery) return null;

  return {
    isRetrying: queries.some((query) => query.isFetching),
    retry: () => {
      for (const query of queries) {
        if (query.isError) void query.refetch();
      }
    },
  };
}
