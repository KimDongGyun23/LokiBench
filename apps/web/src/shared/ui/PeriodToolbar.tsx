import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';

interface PeriodToolbarProps {
  // 가운데에 적을 보고 있는 기간
  label: string;
  previousLabel: string;
  nextLabel: string;
  // 보고 있는 기간이 지금 기간인지
  isLatest: boolean;
  onPrevious: () => void;
  onNext: () => void;
  action: ReactNode;
}

/**
 * 기간을 한 칸씩 옮기는 툴바. 왼쪽에서 앞뒤 기간으로 옮기고 오른쪽 끝에 화면의 버튼을 둔다.
 *
 * - 지금 기간을 볼 때 다음 버튼은 흐리게 보이고 눌러도 옮기지 않는다 (아직 오지 않은 기간은 기록이 없음)
 *
 * @param props.label 보고 있는 기간
 * @param props.previousLabel 앞 기간으로 가는 버튼 글자
 * @param props.nextLabel 뒤 기간으로 가는 버튼 글자
 * @param props.isLatest 보고 있는 기간이 지금 기간인지
 * @param props.onPrevious 앞 기간으로 옮길 때 부르는 함수
 * @param props.onNext 뒤 기간으로 옮길 때 부르는 함수
 * @param props.action 오른쪽 끝에 둘 버튼
 */
export function PeriodToolbar({
  label,
  previousLabel,
  nextLabel,
  isLatest,
  onPrevious,
  onNext,
  action,
}: PeriodToolbarProps) {
  return (
    <div className="flex items-center gap-2.5 px-7 pt-3">
      <Button
        className="rounded-full"
        onClick={onPrevious}
      >
        {previousLabel}
      </Button>
      <span className="text-control-md font-semibold tabular-nums">{label}</span>
      <Button
        aria-disabled={isLatest}
        className={cn('rounded-full', isLatest && 'cursor-default opacity-50 hover:bg-transparent')}
        onClick={() => {
          if (!isLatest) onNext();
        }}
      >
        {nextLabel}
      </Button>
      <div className="ml-auto">{action}</div>
    </div>
  );
}
