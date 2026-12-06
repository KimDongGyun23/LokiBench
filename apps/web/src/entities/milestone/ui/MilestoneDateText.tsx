import { formatMonthDay } from '@/shared/lib/date';

interface MilestoneDateTextProps {
  date: string | null;
}

/**
 * 마일스톤의 날짜 하나를 짧은 표기로 보인다.
 *
 * - 날짜가 없으면 회색 "없음"이다
 *
 * @param props.date 날짜 문자열 (YYYY-MM-DD), 없으면 null
 */
export function MilestoneDateText({ date }: MilestoneDateTextProps) {
  if (date === null) return <span className="text-faint">없음</span>;

  return <span className="tabular-nums">{formatMonthDay({ date, today: new Date() })}</span>;
}
