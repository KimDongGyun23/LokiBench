import { readViewedDate } from './read-viewed-date';

// 2026-10-25 일요일
const TODAY = new Date(2026, 9, 25, 9);

describe('주소에서 보는 날짜 읽기', () => {
  test('처음 열면 오늘을 보이도록 날짜가 없으면 오늘을 준다', () => {
    expect(readViewedDate({ value: null, today: TODAY })).toBe('2026-10-25');
  });

  test('지난 날을 다시 볼 수 있도록 지난 날짜는 그대로 준다', () => {
    expect(readViewedDate({ value: '2026-10-24', today: TODAY })).toBe('2026-10-24');
  });

  test.each(['abc', '2026-02-30', '2026-10-5', '20261024'])(
    '잘못된 주소로도 화면이 열리도록 날짜로 읽을 수 없으면 오늘을 준다 (%s)',
    (value) => {
      expect(readViewedDate({ value, today: TODAY })).toBe('2026-10-25');
    },
  );

  test('아직 오지 않은 날은 기록이 없으므로 오늘보다 뒤면 오늘을 준다', () => {
    expect(readViewedDate({ value: '2026-10-26', today: TODAY })).toBe('2026-10-25');
  });
});
