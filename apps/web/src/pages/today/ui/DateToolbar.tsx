import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import { dayjs } from '@/shared/lib/dayjs';
import { Button } from '@/shared/ui/Button';

// 요일 한 글자 (dayjs의 day()와 같은 순서, 일요일이 0)
const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

interface DateToolbarProps {
  // 보고 있는 날짜 (YYYY-MM-DD)
  date: string;
  isToday: boolean;
  onMove: (date: string) => void;
  action: ReactNode;
}

/**
 * 오늘 화면의 툴바. 왼쪽에서 하루씩 날짜를 옮기고 오른쪽 끝에 화면의 버튼을 둔다.
 *
 * - 오늘을 볼 때 [내일 →]은 흐리게 보이고 눌러도 옮기지 않는다 (아직 오지 않은 날은 기록이 없음)
 *
 * @param props.date 보고 있는 날짜
 * @param props.isToday 보고 있는 날짜가 오늘인지
 * @param props.onMove 옮길 날짜를 받는 함수
 * @param props.action 오른쪽 끝에 둘 버튼
 */
export function DateToolbar({ date, isToday, onMove, action }: DateToolbarProps) {
  const day = dayjs(date);

  return (
    <div className="flex items-center gap-2.5 px-7 pt-3">
      <Button
        className="rounded-full"
        onClick={() => onMove(day.subtract(1, 'day').format('YYYY-MM-DD'))}
      >
        ← 어제
      </Button>
      <span className="text-control-md font-semibold tabular-nums">
        {day.format('M월 D일')} ({WEEKDAY_LABELS[day.day()]})
      </span>
      <Button
        aria-disabled={isToday}
        className={cn('rounded-full', isToday && 'cursor-default opacity-50 hover:bg-transparent')}
        onClick={() => {
          if (!isToday) onMove(day.add(1, 'day').format('YYYY-MM-DD'));
        }}
      >
        내일 →
      </Button>
      <div className="ml-auto">{action}</div>
    </div>
  );
}
