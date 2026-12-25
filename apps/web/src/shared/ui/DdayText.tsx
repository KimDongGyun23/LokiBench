import { cn } from '@/shared/lib/cn';
import { type DdayTone, formatDday, formatMonthDay } from '@/shared/lib/date';

import { Tooltip } from './Tooltip';

// 마감 D-n 표기의 색 (오늘 마감과 지난 마감은 굵게)
const DDAY_TONE_CLASS: Record<DdayTone, string> = {
  normal: 'text-muted-fg',
  today: 'text-peach font-semibold',
  overdue: 'text-coral font-semibold',
};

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
