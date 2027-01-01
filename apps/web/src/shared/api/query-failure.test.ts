import { getQueryFailure } from './query-failure';

const received = () => ({ data: [], isError: false, isFetching: false, refetch: vi.fn() });
const loading = () => ({ data: undefined, isError: false, isFetching: true, refetch: vi.fn() });
const failed = () => ({ data: undefined, isError: true, isFetching: false, refetch: vi.fn() });
// 받은 값이 있는 채로 다시 받기에 실패함
const staleFailed = () => ({ data: [], isError: true, isFetching: false, refetch: vi.fn() });

describe('getQueryFailure', () => {
  test('모두 받았거나 받는 중이면 null을 돌려준다', () => {
    expect(getQueryFailure([received(), loading()])).toBeNull();
  });

  test('보던 화면을 지우지 않기 위해, 받은 값이 있으면 다시 받기에 실패해도 null을 돌려준다', () => {
    expect(getQueryFailure([received(), staleFailed()])).toBeNull();
  });

  test('하나라도 받지 못하면 실패 상태를 돌려준다', () => {
    expect(getQueryFailure([received(), failed()])).toMatchObject({ isRetrying: false });
  });

  test('다시 시도를 겹쳐 누르지 않게 하기 위해, 하나라도 받는 중이면 isRetrying이 true다', () => {
    expect(getQueryFailure([failed(), loading()])).toMatchObject({ isRetrying: true });
  });

  test('이미 받은 것을 또 받지 않기 위해, retry는 실패한 것만 다시 받는다', () => {
    const queries = [received(), failed(), staleFailed()] as const;

    getQueryFailure(queries)?.retry();

    expect(queries.map(({ refetch }) => refetch.mock.calls.length)).toEqual([0, 1, 1]);
  });
});
