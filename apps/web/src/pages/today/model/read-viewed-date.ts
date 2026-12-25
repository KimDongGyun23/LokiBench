import { dayjs } from '@/shared/lib/dayjs';

interface ReadViewedDateParams {
  // 주소의 date 값 (없으면 null)
  value: string | null;
  today: Date;
}

/**
 * 주소의 값에서 오늘 화면이 보일 날짜를 읽는다.
 *
 * - 값이 없거나, 달력에 있는 YYYY-MM-DD가 아니거나, 오늘보다 뒤면 오늘을 준다
 *
 * @param params.value 주소의 date 값
 * @param params.today 지금 시각
 * @returns 보일 날짜 (YYYY-MM-DD)
 */
export function readViewedDate({ value, today }: ReadViewedDateParams): string {
  const todayDate = dayjs(today).format('YYYY-MM-DD');
  if (value === null) return todayDate;

  // 2026-02-30처럼 없는 날은 dayjs가 다음 달로 넘겨 읽으므로, 다시 적은 글자가 같은지로 가림
  const isCalendarDate = dayjs(value).format('YYYY-MM-DD') === value;

  return isCalendarDate && value <= todayDate ? value : todayDate;
}
