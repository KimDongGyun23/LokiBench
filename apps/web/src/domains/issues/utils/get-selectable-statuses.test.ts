import { getSelectableStatuses } from './get-selectable-statuses';

describe('고를 수 있는 상태', () => {
  test('끝난 이슈는 다시 열기만 할 수 있도록 DONE이면 To do와 지금 상태만 고를 수 있다', () => {
    expect(getSelectableStatuses('DONE')).toEqual(['TODO', 'DONE']);
  });

  test('열린 이슈는 단계를 건너뛸 수 있도록 넷 모두 고를 수 있다', () => {
    expect(getSelectableStatuses('IN_REVIEW')).toEqual([
      'TODO',
      'IN_PROGRESS',
      'IN_REVIEW',
      'DONE',
    ]);
  });
});
