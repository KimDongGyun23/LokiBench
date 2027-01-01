import type { UseQueryResult } from '@tanstack/react-query';

// 상태를 합치고 다시 받는 데 쓰는 조회 값
type CombinableQuery = Pick<UseQueryResult, 'data' | 'isError' | 'refetch'>;

// 이름마다 그 조회가 받은 값
type ReceivedData<Queries extends Record<string, CombinableQuery>> = {
  [Name in keyof Queries]: Exclude<Queries[Name]['data'], undefined>;
};

// 조회 여럿을 합친 상태 (받지 못함, 받는 중, 다 받음)
type CombinedQueryResults<Data> =
  { status: 'error'; retry: () => void } | { status: 'pending' } | { status: 'ready'; data: Data };

/**
 * 모은 값에 모든 조회의 값이 들어 있는지 확인한다.
 *
 * - 이름으로 다시 모은 값은 이름마다의 타입을 잃으므로, 확인한 뒤 조회의 타입으로 좁힌다
 *
 * @param data 이름마다 모은 값
 * @param queries 값을 모은 조회들
 * @returns 모두 받았는지
 */
function isAllReceived<Queries extends Record<string, CombinableQuery>>(
  data: Record<string, unknown>,
  queries: Queries,
): data is ReceivedData<Queries> {
  return Object.keys(queries).every((name) => data[name] !== undefined);
}

/**
 * 화면에 모두 있어야 하는 조회들을 상태 하나로 합친다.
 *
 * - 다른 것을 받는 중이어도 하나를 받지 못하면 error다
 * - 받은 값이 있으면 다시 받기에 실패해도 error로 바꾸지 않는다 (보던 화면을 그대로 둠)
 * - retry는 실패한 것만 다시 받는다
 *
 * @param queries 이름을 붙인 조회들
 * @returns 합친 상태와, 다 받았으면 같은 이름으로 담은 값
 */
export function combineQueryResults<Queries extends Record<string, CombinableQuery>>(
  queries: Queries,
): CombinedQueryResults<ReceivedData<Queries>> {
  const queryList = Object.values(queries);

  const hasUnavailableQuery = queryList.some((query) => query.data === undefined && query.isError);
  if (hasUnavailableQuery) {
    return {
      status: 'error',
      retry: () => {
        for (const query of queryList) {
          if (query.isError) void query.refetch();
        }
      },
    };
  }

  const data = Object.fromEntries(
    Object.entries(queries).map(([name, query]) => [name, query.data]),
  );
  return isAllReceived(data, queries) ? { status: 'ready', data } : { status: 'pending' };
}
