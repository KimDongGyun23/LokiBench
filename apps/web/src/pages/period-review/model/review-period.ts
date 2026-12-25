import { dayjs } from '@/shared/lib/dayjs';

// 돌아볼 기간의 단위
export type ReviewUnit = 'week' | 'month';

// 돌아볼 기간 하나 (start는 그 기간 첫날 YYYY-MM-DD, from부터 to 직전까지)
export interface ReviewPeriod {
  start: string;
  from: Date;
  to: Date;
  label: string;
}

interface ToReviewPeriodParams {
  unit: ReviewUnit;
  // 기간 안의 아무 날 (YYYY-MM-DD 또는 시각)
  date: string | Date;
  today: Date;
}

interface ReadReviewPeriodParams {
  unit: ReviewUnit;
  // 주소의 date 값 (없으면 null)
  value: string | null;
  today: Date;
}

interface ShiftReviewPeriodParams {
  unit: ReviewUnit;
  period: ReviewPeriod;
  // 앞 기간이면 -1, 뒤 기간이면 1
  step: -1 | 1;
  today: Date;
}

function toReviewPeriod({ unit, date, today }: ToReviewPeriodParams): ReviewPeriod {
  // 주는 월요일에 시작함
  const from = dayjs(date).startOf(unit === 'week' ? 'isoWeek' : 'month');
  const to = from.add(1, unit);

  let label = from.format('YYYY년 M월');
  if (unit === 'week') {
    const lastDay = to.subtract(1, 'day');
    // 해가 바뀌는 주는 한쪽만 올해여도 두 끝에 연도를 붙임
    const isThisYear = from.isSame(today, 'year') && lastDay.isSame(today, 'year');
    const format = isThisYear ? 'M/D' : 'YYYY/M/D';
    label = `${from.format(format)} ~ ${lastDay.format(format)}`;
  }

  return { start: from.format('YYYY-MM-DD'), from: from.toDate(), to: to.toDate(), label };
}

/**
 * 주소의 값에서 주간, 월간 화면이 보일 기간을 읽는다.
 *
 * - 값이 속한 주(월요일부터 일요일) 또는 달(1일부터 말일)을 준다
 * - 값이 없거나, 달력에 있는 YYYY-MM-DD가 아니거나, 오늘보다 뒤면 지금 기간을 준다
 * - 기간 글자는 주가 M/D ~ M/D(올해가 아닌 날이 끼면 YYYY/M/D), 달이 YYYY년 M월이다
 *
 * @param params.unit 기간의 단위
 * @param params.value 주소의 date 값
 * @param params.today 지금 시각
 * @returns 보일 기간
 */
export function readReviewPeriod({ unit, value, today }: ReadReviewPeriodParams): ReviewPeriod {
  const todayDate = dayjs(today).format('YYYY-MM-DD');
  // 2026-02-30처럼 없는 날은 dayjs가 다음 달로 넘겨 읽으므로, 다시 적은 글자가 같은지로 가림
  const isViewable =
    value !== null && dayjs(value).format('YYYY-MM-DD') === value && value <= todayDate;

  return toReviewPeriod({ unit, date: isViewable ? value : today, today });
}

/**
 * 한 칸 앞이나 뒤의 기간을 구한다.
 *
 * @param params.unit 기간의 단위
 * @param params.period 기준 기간
 * @param params.step 앞 기간이면 -1, 뒤 기간이면 1
 * @param params.today 지금 시각 (기간 글자의 연도 표기를 정함)
 * @returns 옮긴 기간
 */
export function shiftReviewPeriod({
  unit,
  period,
  step,
  today,
}: ShiftReviewPeriodParams): ReviewPeriod {
  return toReviewPeriod({ unit, date: dayjs(period.start).add(step, unit).toDate(), today });
}
