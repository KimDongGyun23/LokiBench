import { combineQueryResults } from './combine-query-results';

const received = (data: string) => ({ data, isError: false, refetch: vi.fn() });
const loading = () => ({ data: undefined, isError: false, refetch: vi.fn() });
const failed = () => ({ data: undefined, isError: true, refetch: vi.fn() });
// 받은 값이 있는 채로 다시 받기에 실패함
const staleFailed = (data: string) => ({ data, isError: true, refetch: vi.fn() });

describe('combineQueryResults', () => {
  test('모두 받았으면 받은 값을 넘긴 이름 그대로 돌려준다', () => {
    expect(combineQueryResults({ title: received('가계부'), memo: received('') })).toEqual({
      status: 'ready',
      data: { title: '가계부', memo: '' },
    });
  });

  test('일부만 그리지 않기 위해, 하나라도 받는 중이면 pending이다', () => {
    expect(combineQueryResults({ title: received('가계부'), memo: loading() })).toEqual({
      status: 'pending',
    });
  });

  test('실패를 바로 알리기 위해, 다른 것을 받는 중이어도 하나가 실패하면 error다', () => {
    expect(combineQueryResults({ title: loading(), memo: failed() }).status).toBe('error');
  });

  test('보던 화면을 지우지 않기 위해, 받은 값이 있으면 다시 받기에 실패해도 ready다', () => {
    expect(
      combineQueryResults({ title: received('가계부'), memo: staleFailed('어제 메모') }),
    ).toEqual({
      status: 'ready',
      data: { title: '가계부', memo: '어제 메모' },
    });
  });

  test('이미 받은 것을 또 받지 않기 위해, retry는 실패한 것만 다시 받는다', () => {
    const queries = {
      title: received('가계부'),
      memo: failed(),
      due: staleFailed('2026-12-09'),
    };
    const combined = combineQueryResults(queries);
    if (combined.status !== 'error') throw new Error('실패 상태여야 함');

    combined.retry();

    expect(queries.title.refetch).not.toHaveBeenCalled();
    expect(queries.memo.refetch).toHaveBeenCalledOnce();
    expect(queries.due.refetch).toHaveBeenCalledOnce();
  });
});
