import { formatDday, formatMonthDay } from './date';

// 테스트의 오늘 (로컬 2026-11-28)
const TODAY = new Date(2026, 10, 28);

describe('날짜 표기', () => {
  test('앱 전체가 짧게 읽히도록 올해 날짜는 연도 없이 M/D로 쓴다', () => {
    expect(formatMonthDay({ date: '2026-12-01', today: TODAY })).toBe('12/1');
  });

  test('다른 해의 날짜를 올해로 읽지 않도록 올해가 아니면 YYYY/M/D로 쓴다', () => {
    expect(formatMonthDay({ date: '2025-12-20', today: TODAY })).toBe('2025/12/20');
  });

  test('자정 근처에도 하루가 밀리지 않도록 시각을 주면 UTC가 아니라 로컬 날짜로 쓴다', () => {
    // 한국 시간 2026-01-05 00:30 (UTC로는 1월 4일)
    const justAfterMidnight = new Date(2026, 0, 5, 0, 30);

    expect(formatMonthDay({ date: justAfterMidnight, today: new Date(2026, 0, 5) })).toBe('1/5');
  });
});

describe('마감 D-n 표기', () => {
  test('마감까지 남은 날을 세도록 내일 마감이면 D-1을 보통 색으로 쓴다', () => {
    expect(formatDday({ due: '2026-11-29', today: TODAY })).toEqual({
      label: 'D-1',
      tone: 'normal',
    });
  });

  test('오늘 끝내야 하는 일이 눈에 띄도록 오늘 마감이면 D-DAY를 오늘 색으로 쓴다', () => {
    expect(formatDday({ due: '2026-11-28', today: TODAY })).toEqual({
      label: 'D-DAY',
      tone: 'today',
    });
  });

  test('늦은 일이 눈에 띄도록 지난 마감은 지난 날 수를 D+n으로 쓴다', () => {
    expect(formatDday({ due: '2026-11-27', today: TODAY })).toEqual({
      label: 'D+1',
      tone: 'overdue',
    });
  });

  test('해가 바뀌어도 날 수가 맞도록 다음 해 마감까지 이어서 센다', () => {
    expect(formatDday({ due: '2027-01-01', today: TODAY }).label).toBe('D-34');
  });

  test('오늘의 시각에 따라 날 수가 바뀌지 않도록 오늘은 로컬 날짜로만 센다', () => {
    const lateToday = new Date(2026, 10, 28, 23, 59);

    expect(formatDday({ due: '2026-11-29', today: lateToday }).label).toBe('D-1');
  });
});

describe('마감 D-n 표기: 서머타임', () => {
  const originalTimeZone = process.env.TZ;

  beforeEach(() => {
    // 3월 8일에 하루가 23시간, 11월 1일에 25시간인 시간대
    process.env.TZ = 'America/New_York';
  });

  afterEach(() => {
    process.env.TZ = originalTimeZone;
  });

  test('하루가 23시간인 날을 끼어도 날 수가 줄지 않도록 달력 날짜로 센다', () => {
    const today = new Date(2026, 2, 7, 23, 30);

    expect(formatDday({ due: '2026-03-09', today }).label).toBe('D-2');
  });

  test('하루가 25시간인 날을 끼어도 날 수가 늘지 않도록 달력 날짜로 센다', () => {
    const today = new Date(2026, 9, 31, 10);

    expect(formatDday({ due: '2026-11-02', today }).label).toBe('D-2');
  });
});
