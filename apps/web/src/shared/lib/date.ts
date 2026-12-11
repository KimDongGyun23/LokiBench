/**
 * 날짜 문자열(YYYY-MM-DD)과 로컬 날짜를 오가는 함수 모음
 *
 * - to~: 코드가 다시 쓰는 값으로 바꾼다 (계약 형식 문자열, 나눈 숫자)
 * - format~: 화면에 보일 표기를 만든다
 */

// 날짜 문자열(YYYY-MM-DD)을 연, 월, 일 숫자로 나눈 값
interface DateParts {
  year: number;
  // 1월이 1
  month: number;
  day: number;
}

/**
 * 날짜 문자열(YYYY-MM-DD)을 연, 월, 일 숫자로 나눈다.
 *
 * - `new Date('YYYY-MM-DD')`는 UTC 자정으로 읽어서 로컬에서 하루가 밀릴 수 있으므로 글자를 직접 나눈다
 *
 * @param date 날짜 문자열 (YYYY-MM-DD)
 * @returns 연, 월(1월이 1), 일
 * @example
 * toDateParts('2026-12-01'); // { year: 2026, month: 12, day: 1 }
 */
export function toDateParts(date: string): DateParts {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  return { year, month, day };
}

/**
 * 로컬 날짜를 날짜 문자열(YYYY-MM-DD)로 쓴다.
 *
 * - `toISOString()`은 UTC 날짜라 자정 근처에 하루가 밀리므로 로컬 연, 월, 일로 만든다
 *
 * @param date 바꿀 시각
 * @returns 날짜 문자열 (YYYY-MM-DD)
 * @example
 * // 한국 시간 2026-01-05 00:30 (UTC로는 1월 4일)
 * toDateOnly(new Date(2026, 0, 5, 0, 30)); // '2026-01-05'
 */
export function toDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// 날짜 표기를 만들 때 넘기는 값
interface FormatMonthDayParams {
  date: string;
  today: Date;
}

/**
 * 날짜를 앱 전체에서 쓰는 짧은 표기로 쓴다.
 *
 * - 올해면 M/D, 아니면 YYYY/M/D (올해는 로컬 날짜 기준)
 *
 * @param params.date 날짜 문자열 (YYYY-MM-DD)
 * @param params.today 오늘 (올해를 정함)
 * @returns 날짜 표기
 * @example
 * // 오늘이 2026-11-28일 때
 * formatMonthDay({ date: '2026-12-01', today }); // '12/1'
 * formatMonthDay({ date: '2025-12-20', today }); // '2025/12/20'
 */
export function formatMonthDay({ date, today }: FormatMonthDayParams): string {
  const { year, month, day } = toDateParts(date);
  if (year === today.getFullYear()) return `${month}/${day}`;
  return `${year}/${month}/${day}`;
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

// 하루의 밀리초
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 마감까지 남은 날을 D-n 표기로 쓴다.
 *
 * - n = 마감일 - 오늘 (둘 다 로컬 날짜, 오늘의 시각은 보지 않음)
 * - 날 수는 UTC 자정끼리 빼서 세므로 서머타임으로 하루가 23시간이어도 어긋나지 않는다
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
  const { year, month, day } = toDateParts(due);
  const dueTime = Date.UTC(year, month - 1, day);
  const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysLeft = Math.round((dueTime - todayTime) / DAY_MS);

  if (daysLeft > 0) return { label: `D-${daysLeft}`, tone: 'normal' };
  if (daysLeft === 0) return { label: 'D-DAY', tone: 'today' };
  return { label: `D+${-daysLeft}`, tone: 'overdue' };
}
