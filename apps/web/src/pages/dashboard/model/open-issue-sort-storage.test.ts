import { DEFAULT_OPEN_ISSUE_SORT } from './open-issue-sort';
import { readOpenIssueSort, writeOpenIssueSort } from './open-issue-sort-storage';

// 대시보드 열린 이슈 표의 정렬을 기억하는 키
const STORAGE_KEY = 'lokibench.dashboard.sort';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('열린 이슈 표 정렬 기억', () => {
  test('다시 열어도 같은 순서로 보도록 저장한 정렬을 그대로 읽는다', () => {
    // When
    writeOpenIssueSort({ column: 'project', direction: 'desc' });

    // Then
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"column":"project","direction":"desc"}');
    expect(readOpenIssueSort()).toEqual({ column: 'project', direction: 'desc' });
  });

  test.each([
    ['저장한 값이 없으면', null],
    ['JSON이 아니면', '{column'],
    ['프로젝트 테이블에만 있는 열이면', '{"column":"createdAt","direction":"asc"}'],
  ])('표가 깨지지 않도록 %s 마감 오름차순으로 본다', (_, stored) => {
    // Given
    if (stored !== null) localStorage.setItem(STORAGE_KEY, stored);

    // Then
    expect(readOpenIssueSort()).toEqual(DEFAULT_OPEN_ISSUE_SORT);
  });

  test('저장하지 못해도 화면이 멈추지 않도록 저장소가 막혀도 예외를 던지지 않는다', () => {
    // Given
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    // Then
    expect(() => writeOpenIssueSort({ column: 'title', direction: 'asc' })).not.toThrow();
  });
});
