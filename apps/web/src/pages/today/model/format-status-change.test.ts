import { formatStatusChange } from './format-status-change';

describe('그날 상태 변화 글자', () => {
  test('한 줄로 짧게 읽히도록 중간에 거친 상태는 빼고 첫 상태와 끝 상태만 적는다', () => {
    expect(formatStatusChange(['TODO', 'IN_PROGRESS', 'IN_REVIEW'])).toBe('To do → In review');
    expect(formatStatusChange(['IN_REVIEW', 'DONE'])).toBe('In review → Done');
  });

  test('제자리로 돌아온 까닭이 보이도록 첫 상태와 끝 상태가 같으면 거쳐 온 상태를 모두 적는다', () => {
    expect(formatStatusChange(['IN_PROGRESS', 'IN_REVIEW', 'IN_PROGRESS'])).toBe(
      'In progress → In review → In progress',
    );
  });
});
