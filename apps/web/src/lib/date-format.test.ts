import { formatMonthDay, toDateOnly } from './date-format';

// 테스트의 오늘 (로컬 2026-11-28)
const TODAY = new Date(2026, 10, 28);

describe('날짜 표기', () => {
  test('앱 전체가 짧게 읽히도록 올해 날짜는 연도 없이 M/D로 쓴다', () => {
    expect(formatMonthDay({ date: '2026-12-01', today: TODAY })).toBe('12/1');
  });

  test('다른 해의 날짜를 올해로 읽지 않도록 올해가 아니면 YYYY/M/D로 쓴다', () => {
    expect(formatMonthDay({ date: '2025-12-20', today: TODAY })).toBe('2025/12/20');
  });
});

describe('날짜만 남기기', () => {
  test('자정 근처에도 하루가 밀리지 않도록 UTC가 아니라 로컬 날짜로 YYYY-MM-DD를 만든다', () => {
    expect(toDateOnly(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});
