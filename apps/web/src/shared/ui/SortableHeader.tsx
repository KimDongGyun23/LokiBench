import { ArrowDown, ArrowUp } from 'lucide-react';

import { cn } from '@/shared/lib/cn';

// 정렬 방향
export type SortDirection = 'asc' | 'desc';

// 표의 정렬 기준 (어느 열을 어느 방향으로)
export interface ColumnSort<Column extends string> {
  column: Column;
  direction: SortDirection;
}

interface SortableHeaderProps<Column extends string> {
  column: Column;
  label: string;
  sort: ColumnSort<Column>;
  onSortChange: (sort: ColumnSort<Column>) => void;
  className?: string;
}

/**
 * 눌러서 정렬하는 열 머리를 그린다.
 *
 * - 같은 열을 다시 누르면 방향을 뒤집고, 다른 열을 누르면 그 열의 오름차순부터
 * - 정렬 중인 열만 방향 아이콘과 aria-sort를 단다
 *
 * @param props.column 이 머리의 열
 * @param props.label 열 이름
 * @param props.sort 지금 정렬
 * @param props.onSortChange 새 정렬을 넘겨 부를 함수
 * @param props.className th에 더할 클래스 (폭, 정렬)
 */
export function SortableHeader<Column extends string>({
  column,
  label,
  sort,
  onSortChange,
  className,
}: SortableHeaderProps<Column>) {
  const isSorted = sort.column === column;
  const SortIcon = sort.direction === 'asc' ? ArrowUp : ArrowDown;

  // 같은 열이면 방향만 뒤집고, 다른 열이면 오름차순으로 바꿈
  const handleClick = () => {
    if (isSorted) {
      onSortChange({ column, direction: sort.direction === 'asc' ? 'desc' : 'asc' });
      return;
    }
    onSortChange({ column, direction: 'asc' });
  };

  return (
    <th
      scope="col"
      aria-sort={isSorted ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
      className={className}
    >
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          'hover:text-fg focus-visible:ring-ring inline-flex cursor-pointer items-center gap-0.5 rounded-sm font-semibold outline-none focus-visible:ring-3',
          isSorted && 'text-fg',
        )}
      >
        {label}
        {isSorted && (
          <SortIcon
            aria-hidden
            className="size-3"
          />
        )}
      </button>
    </th>
  );
}
