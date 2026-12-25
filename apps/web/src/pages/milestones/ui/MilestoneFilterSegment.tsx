import type { MilestoneFilter } from '@/pages/milestones/model/filter-milestones';
import { cn } from '@/shared/lib/cn';

interface FilterButtonProps {
  value: MilestoneFilter;
  label: string;
  filter: MilestoneFilter;
  counts: Record<MilestoneFilter, number> | undefined;
  onFilterChange: (filter: MilestoneFilter) => void;
}

// 세그먼트의 필터 하나, 고른 것은 흰 바탕과 굵은 글자
function FilterButton({ value, label, filter, counts, onFilterChange }: FilterButtonProps) {
  const isSelected = value === filter;

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onFilterChange(value)}
      className={cn(
        'text-muted-fg focus-visible:ring-ring text-control-md inline-flex h-7 cursor-pointer items-center gap-1.25 rounded-md px-3 outline-none focus-visible:ring-3',
        isSelected && 'bg-surface text-fg font-semibold shadow-sm',
      )}
    >
      {label}
      {counts && (
        <>
          {' '}
          <b className="font-medium tabular-nums">{counts[value]}</b>
        </>
      )}
    </button>
  );
}

interface MilestoneFilterSegmentProps {
  filter: MilestoneFilter;
  counts: Record<MilestoneFilter, number> | undefined;
  onFilterChange: (filter: MilestoneFilter) => void;
}

/**
 * 전체, 열림, 닫힘 중 하나를 고르는 회색 세그먼트를 그린다.
 *
 * - 개수를 모르면 0이 없다는 뜻으로 읽히지 않도록 숫자 없이 이름만 그린다
 *
 * @param props.filter 지금 고른 필터
 * @param props.counts 필터별 마일스톤 수 (모르면 없음)
 * @param props.onFilterChange 필터를 고르면 부름
 */
export function MilestoneFilterSegment({
  filter,
  counts,
  onFilterChange,
}: MilestoneFilterSegmentProps) {
  return (
    <div
      role="group"
      aria-label="상태 필터"
      className="bg-muted rounded-control-md flex gap-0.5 p-0.5"
    >
      <FilterButton
        value="all"
        label="전체"
        filter={filter}
        counts={counts}
        onFilterChange={onFilterChange}
      />
      <FilterButton
        value="open"
        label="열림"
        filter={filter}
        counts={counts}
        onFilterChange={onFilterChange}
      />
      <FilterButton
        value="closed"
        label="닫힘"
        filter={filter}
        counts={counts}
        onFilterChange={onFilterChange}
      />
    </div>
  );
}
