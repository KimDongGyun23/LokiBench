import { DEFAULT_TABLE_SORT } from './table-sort';
import { readTableSort, writeTableSort } from './table-sort-storage';

// 독서 기록 프로젝트
const PROJECT_ID = 3;

// 이 프로젝트의 테이블 정렬을 기억하는 키
const STORAGE_KEY = 'lokibench.table.sort.3';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('테이블 정렬 기억', () => {
  test('다시 열어도 같은 순서로 보도록 저장한 정렬을 그대로 읽는다', () => {
    // When
    writeTableSort({ projectId: PROJECT_ID, sort: { column: 'due', direction: 'desc' } });

    // Then
    expect(readTableSort(PROJECT_ID)).toEqual({ column: 'due', direction: 'desc' });
  });

  test('프로젝트마다 따로 기억하도록 프로젝트 id를 넣은 키에 저장한다', () => {
    // When
    writeTableSort({ projectId: PROJECT_ID, sort: { column: 'title', direction: 'asc' } });

    // Then
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"column":"title","direction":"asc"}');
  });

  test('처음 연 프로젝트는 번호순으로 보도록 저장한 값이 없으면 기본 정렬을 준다', () => {
    expect(readTableSort(PROJECT_ID)).toEqual(DEFAULT_TABLE_SORT);
  });

  test.each(['{', '"due"', '{"column":"assignee","direction":"asc"}', '{"column":"due"}'])(
    '깨진 값 때문에 테이블이 멈추지 않도록 읽지 못하는 값(%s)이면 기본 정렬을 준다',
    (stored) => {
      // Given
      localStorage.setItem(STORAGE_KEY, stored);

      // Then
      expect(readTableSort(PROJECT_ID)).toEqual(DEFAULT_TABLE_SORT);
    },
  );

  test('저장소를 쓸 수 없는 브라우저에서도 정렬이 멈추지 않도록 저장에 실패하면 예외 없이 넘어간다', () => {
    // Given: 저장 공간이 가득 참
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('가득 참', 'QuotaExceededError');
    });

    // When
    const write = () =>
      writeTableSort({ projectId: PROJECT_ID, sort: { column: 'due', direction: 'asc' } });

    // Then
    expect(write).not.toThrow();
  });
});
