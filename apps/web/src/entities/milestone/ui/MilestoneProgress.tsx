import { cn } from '@/shared/lib/cn';

interface MilestoneProgressProps {
  doneCount: number;
  totalCount: number;
  // 채울 색 (없으면 기본 민트)
  fillColor?: string;
  barClassName?: string;
  countClassName?: string;
}

/**
 * 마일스톤 진행 바와 "완료 / 전체"를 그린다.
 *
 * - 든 이슈가 없으면 빈 바다
 * - 둘을 감싸지 않고 나란히 돌려주므로 놓는 자리의 줄 배치를 그대로 따른다
 *
 * @param props.doneCount 닫힌 이슈 수
 * @param props.totalCount 전체 이슈 수
 * @param props.fillColor 채울 색 (프로젝트 색처럼 자리마다 다를 때)
 * @param props.barClassName 바의 폭
 * @param props.countClassName 숫자의 폭과 크기
 */
export function MilestoneProgress({
  doneCount,
  totalCount,
  fillColor,
  barClassName,
  countClassName,
}: MilestoneProgressProps) {
  const percent = totalCount === 0 ? 0 : (doneCount / totalCount) * 100;

  return (
    <>
      <span
        aria-hidden
        className={cn('bg-muted block h-1.5 overflow-hidden rounded-full', barClassName)}
      >
        <span
          className={cn('block h-full rounded-full', fillColor === undefined && 'bg-mint')}
          style={{ width: `${percent}%`, backgroundColor: fillColor }}
        />
      </span>
      <span className={cn('text-muted-fg tabular-nums', countClassName)}>
        {doneCount} / {totalCount}
      </span>
    </>
  );
}
