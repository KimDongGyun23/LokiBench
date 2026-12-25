import { readReviewPeriod, shiftReviewPeriod } from './review-period';

// 2026-10-25 일요일
const TODAY = new Date(2026, 9, 25, 9);

describe('기간 읽기', () => {
  test('주 중간 날짜로 열어도 한 주가 보이도록 그 날짜가 속한 월요일부터 일요일까지를 읽는다', () => {
    // When
    const period = readReviewPeriod({ unit: 'week', value: '2026-10-14', today: TODAY });

    // Then
    expect(period).toEqual({
      start: '2026-10-12',
      from: new Date(2026, 9, 12),
      to: new Date(2026, 9, 19),
      label: '10/12 ~ 10/18',
    });
  });

  test('한 주는 일요일에 끝나므로 일요일 날짜는 그 일요일로 끝나는 주로 읽는다', () => {
    // When
    const period = readReviewPeriod({ unit: 'week', value: '2026-10-18', today: TODAY });

    // Then
    expect(period.start).toBe('2026-10-12');
    expect(period.label).toBe('10/12 ~ 10/18');
  });

  test('달의 길이가 달라도 한 달이 보이도록 1일부터 말일까지를 읽는다', () => {
    // When
    const february = readReviewPeriod({ unit: 'month', value: '2026-02-14', today: TODAY });
    const august = readReviewPeriod({ unit: 'month', value: '2026-08-31', today: TODAY });

    // Then
    expect(february).toEqual({
      start: '2026-02-01',
      from: new Date(2026, 1, 1),
      to: new Date(2026, 2, 1),
      label: '2026년 2월',
    });
    expect(august.from).toEqual(new Date(2026, 7, 1));
    expect(august.to).toEqual(new Date(2026, 8, 1));
  });

  test('주소에 날짜가 없으면 지금을 보도록 이번 주와 이번 달을 읽는다', () => {
    // When
    const week = readReviewPeriod({ unit: 'week', value: null, today: TODAY });
    const month = readReviewPeriod({ unit: 'month', value: null, today: TODAY });

    // Then
    expect(week.start).toBe('2026-10-19');
    expect(week.label).toBe('10/19 ~ 10/25');
    expect(month.start).toBe('2026-10-01');
    expect(month.label).toBe('2026년 10월');
  });

  test.each(['어제', '2026-02-30', '2026-10-26', '2027-01-01'])(
    '잘못된 주소로도 화면이 열리도록 읽을 수 없거나 오늘보다 뒤인 날짜(%s)는 지금 기간으로 읽는다',
    (value) => {
      // When
      const period = readReviewPeriod({ unit: 'week', value, today: TODAY });

      // Then
      expect(period.start).toBe('2026-10-19');
    },
  );

  test('어느 해의 주인지 알 수 있도록 올해가 아닌 날이 낀 주는 두 끝에 연도를 붙인다', () => {
    // When
    const period = readReviewPeriod({ unit: 'week', value: '2026-01-01', today: TODAY });

    // Then
    expect(period.start).toBe('2025-12-29');
    expect(period.label).toBe('2025/12/29 ~ 2026/1/4');
  });
});

describe('기간 옮기기', () => {
  test('한 칸씩 옮기도록 주는 7일, 달은 한 달 앞뒤의 기간을 준다', () => {
    // Given
    const week = readReviewPeriod({ unit: 'week', value: '2026-10-12', today: TODAY });
    const month = readReviewPeriod({ unit: 'month', value: '2026-09-01', today: TODAY });

    // When, Then
    expect(shiftReviewPeriod({ unit: 'week', period: week, step: -1, today: TODAY }).label).toBe(
      '10/5 ~ 10/11',
    );
    expect(shiftReviewPeriod({ unit: 'week', period: week, step: 1, today: TODAY }).start).toBe(
      '2026-10-19',
    );
    expect(shiftReviewPeriod({ unit: 'month', period: month, step: -1, today: TODAY }).start).toBe(
      '2026-08-01',
    );
    expect(shiftReviewPeriod({ unit: 'month', period: month, step: 1, today: TODAY }).label).toBe(
      '2026년 10월',
    );
  });

  test('해를 넘겨도 이어지도록 1월의 지난달은 지난해 12월이다', () => {
    // Given
    const january = readReviewPeriod({ unit: 'month', value: '2026-01-15', today: TODAY });

    // When
    const previous = shiftReviewPeriod({ unit: 'month', period: january, step: -1, today: TODAY });

    // Then
    expect(previous).toEqual({
      start: '2025-12-01',
      from: new Date(2025, 11, 1),
      to: new Date(2026, 0, 1),
      label: '2025년 12월',
    });
  });
});
