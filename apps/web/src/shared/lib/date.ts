/**
 * 날짜를 화면 표기로 바꾸는 함수 모음
 *
 * - 날짜 문자열은 `new Date()`가 아닌 `dayjs()`로 읽는다 (`new Date('YYYY-MM-DD')`는 UTC 자정이라 로컬에서 하루가 밀릴 수 있음)
 */
import { dayjs } from '@/shared/lib/dayjs';

// 날짜 표기를 만들 때 넘기는 값
interface FormatMonthDayParams {
  // 날짜는 문자열(YYYY-MM-DD), 시각은 Date
  date: string | Date;
  today: Date;
}

/**
 * 날짜를 앱 전체에서 쓰는 짧은 표기로 쓴다.
 *
 * - 올해면 M/D, 아니면 YYYY/M/D (올해는 로컬 날짜 기준)
 * - 시각을 주면 그 시각의 로컬 날짜를 쓴다 (UTC 날짜로 쓰면 자정 근처에 하루가 밀림)
 *
 * @param params.date 날짜 문자열 (YYYY-MM-DD) 또는 시각 (Date)
 * @param params.today 오늘 (올해를 정함)
 * @returns 날짜 표기
 * @example
 * // 오늘이 2026-11-28일 때
 * formatMonthDay({ date: '2026-12-01', today }); // '12/1'
 * formatMonthDay({ date: '2025-12-20', today }); // '2025/12/20'
 */
export function formatMonthDay({ date, today }: FormatMonthDayParams): string {
  const day = dayjs(date);
  return day.format(day.isSame(today, 'year') ? 'M/D' : 'YYYY/M/D');
}

// 마감 D-n 표기의 색 (남음, 오늘 마감, 지남)
export type DdayTone = 'normal' | 'today' | 'overdue';

// 마감 D-n 표기를 만들 때 넘기는 값
interface FormatDdayParams {
  due: string;
  today: Date;
}

// 마감 D-n 표기와 그 색
interface Dday {
  label: string;
  tone: DdayTone;
}

/**
 * 마감까지 남은 날을 D-n 표기로 쓴다.
 *
 * - n = 마감일 - 오늘 (둘 다 로컬 날짜, 오늘의 시각은 보지 않음)
 *
 * @param params.due 마감 날짜 문자열 (YYYY-MM-DD)
 * @param params.today 오늘
 * @returns 표기와 색
 * @example
 * // 오늘이 2026-11-28일 때
 * formatDday({ due: '2026-11-29', today }); // { label: 'D-1', tone: 'normal' }
 * formatDday({ due: '2026-11-28', today }); // { label: 'D-DAY', tone: 'today' }
 * formatDday({ due: '2026-11-27', today }); // { label: 'D+1', tone: 'overdue' }
 */
export function formatDday({ due, today }: FormatDdayParams): Dday {
  const daysLeft = dayjs(due).diff(dayjs(today).startOf('day'), 'day');

  if (daysLeft > 0) return { label: `D-${daysLeft}`, tone: 'normal' };
  if (daysLeft === 0) return { label: 'D-DAY', tone: 'today' };
  return { label: `D+${-daysLeft}`, tone: 'overdue' };
}
