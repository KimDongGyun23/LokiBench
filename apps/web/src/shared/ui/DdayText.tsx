import { cn } from '@/shared/lib/cn';
import { formatDday, formatMonthDay } from '@/shared/lib/date';

import { DDAY_TONE_CLASS } from './dday-tone.constant';
import { Tooltip } from './Tooltip';

interface DdayTextProps {
  due: string;
}

/**
 * 마감을 오늘 기준 D-n 글자로 그리고, 마감 날짜는 툴팁으로 보인다.
 *
 * @param props.due 마감일 (YYYY-MM-DD)
 */
export function DdayText({ due }: DdayTextProps) {
  const today = new Date();
  const dday = formatDday({ due, today });

  return (
    <Tooltip content={formatMonthDay({ date: due, today })}>
      <span className={cn('tabular-nums', DDAY_TONE_CLASS[dday.tone])}>{dday.label}</span>
    </Tooltip>
  );
}
