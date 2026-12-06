import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';

import { milestoneQueries } from '@/entities/milestone/api/query-options';
import type { MilestoneFilter } from '@/entities/milestone/model/types';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';

// 세그먼트에 놓는 필터 순서와 이름
const FILTER_OPTIONS: { value: MilestoneFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'open', label: '열림' },
  { value: 'closed', label: '닫힘' },
];

interface MilestoneToolbarActionsProps {
  projectId: number;
  filter: MilestoneFilter;
  onFilterChange: (filter: MilestoneFilter) => void;
}

/**
 * 마일스톤 관리 툴바 오른쪽의 필터와 "새 마일스톤"을 그린다.
 *
 * - 필터는 전체, 열림, 닫힘을 개수와 함께 보이는 회색 세그먼트이고 하나만 고를 수 있다
 * - 마일스톤이 없거나 받기 전이어도 숫자 0으로 그린다
 * - 받지 못했으면 숫자 없이 이름만 그린다
 *
 * @param props.projectId 마일스톤을 볼 프로젝트
 * @param props.filter 지금 고른 필터
 * @param props.onFilterChange 필터를 고르면 부름
 */
export function MilestoneToolbarActions({
  projectId,
  filter,
  onFilterChange,
}: MilestoneToolbarActionsProps) {
  const { data: milestones = [], isError } = useQuery({
    ...milestoneQueries.list(projectId),
    placeholderData: keepPreviousData,
  });

  // 필터 옆에 보일 전체, 열림, 닫힘 개수
  const closedCount = milestones.filter((milestone) => milestone.closedAt !== null).length;
  const counts: Record<MilestoneFilter, number> = {
    all: milestones.length,
    open: milestones.length - closedCount,
    closed: closedCount,
  };

  return (
    <div className="ml-auto flex items-center gap-2">
      {/* 필터 세그먼트 */}
      <div
        role="group"
        aria-label="상태 필터"
        className="bg-muted rounded-control-md flex gap-0.5 p-0.5"
      >
        {FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === filter}
            onClick={() => onFilterChange(option.value)}
            className={cn(
              'text-muted-fg focus-visible:ring-ring text-control-md inline-flex h-7 cursor-pointer items-center gap-1.25 rounded-md px-3 outline-none focus-visible:ring-3',
              option.value === filter && 'bg-surface text-fg font-semibold shadow-sm',
            )}
          >
            {/* 받지 못했으면 0이 없다는 뜻으로 읽히지 않도록 숫자를 뺌 */}
            {option.label}
            {!isError && (
              <>
                {' '}
                <b className="font-medium tabular-nums">{counts[option.value]}</b>
              </>
            )}
          </button>
        ))}
      </div>

      <Button
        asChild
        variant="primary"
      >
        <Link to={`/milestones/new?project=${projectId}`}>
          <Plus
            aria-hidden
            className="size-3.5"
          />
          새 마일스톤
        </Link>
      </Button>
    </div>
  );
}
