import { readCollapsedLanes, readExpandLane, writeCollapsedLanes } from './lane-collapse';

// 독서 기록 프로젝트
const PROJECT_ID = 3;

// 이 프로젝트의 접힘을 기억하는 키
const STORAGE_KEY = 'lokibench.board.collapsed.3';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('레인 접힘 기억', () => {
  test('다시 열어도 접어 둔 레인이 접힌 채 보이도록 저장한 레인을 그대로 읽는다', () => {
    // When
    writeCollapsedLanes({ projectId: PROJECT_ID, lanes: new Set(['m2', 'none']) });

    // Then
    expect(readCollapsedLanes(PROJECT_ID)).toEqual(new Set(['m2', 'none']));
  });

  test('키 이름을 바꾼 뒤에도 접어 둔 레인을 잃지 않도록 예전에 저장한 글자 그대로 읽는다', () => {
    // Given
    localStorage.setItem(`lokibench.board.collapsed.${PROJECT_ID}`, '["m7","none"]');

    // When, Then
    expect(readCollapsedLanes(PROJECT_ID)).toEqual(new Set(['m7', 'none']));
  });

  test('프로젝트마다 따로 기억하도록 프로젝트 id를 넣은 키에 레인 키 배열로 저장한다', () => {
    // When
    writeCollapsedLanes({ projectId: PROJECT_ID, lanes: new Set(['m2']) });

    // Then
    expect(localStorage.getItem(STORAGE_KEY)).toBe('["m2"]');
  });

  test('처음 연 프로젝트는 모두 펼친 채 보이도록 저장한 값이 없으면 빈 묶음을 준다', () => {
    expect(readCollapsedLanes(PROJECT_ID)).toEqual(new Set());
  });

  test.each(['{', '"m2"', '["m2", 3]', '["lane-2"]'])(
    '깨진 값 때문에 보드가 멈추지 않도록 읽지 못하는 값(%s)이면 모두 펼친다',
    (stored) => {
      // Given
      localStorage.setItem(STORAGE_KEY, stored);

      // Then
      expect(readCollapsedLanes(PROJECT_ID)).toEqual(new Set());
    },
  );

  test('저장소를 쓸 수 없는 브라우저에서도 접기가 멈추지 않도록 저장에 실패하면 예외 없이 넘어간다', () => {
    // Given: 저장 공간이 가득 참
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('가득 참', 'QuotaExceededError');
    });

    // When
    const write = () => writeCollapsedLanes({ projectId: PROJECT_ID, lanes: new Set(['m2']) });

    // Then
    expect(write).not.toThrow();
  });
});

describe('펼쳐서 열 레인', () => {
  test('다른 화면이 고른 레인을 펼치도록 주소 이동에 실린 레인 키를 읽는다', () => {
    expect(readExpandLane({ expandLane: 'm3' })).toBe('m3');
    expect(readExpandLane({ expandLane: 'none' })).toBe('none');
  });

  test.each([
    ['실린 값이 없으면', undefined],
    ['null이면', null],
    ['레인 키 모양이 아니면', { expandLane: 'x' }],
    ['마일스톤 id가 양수가 아니면', { expandLane: 'm0' }],
  ])('엉뚱한 레인을 건드리지 않도록 %s null을 준다', (_, state) => {
    expect(readExpandLane(state)).toBeNull();
  });
});
