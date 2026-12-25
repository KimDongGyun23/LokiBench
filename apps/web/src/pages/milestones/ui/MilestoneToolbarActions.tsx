import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';

import { milestoneQueries } from '@/entities/milestone/api/query-options';
import type { MilestoneFilter } from '@/pages/milestones/model/filter-milestones';
import { filterMilestones } from '@/pages/milestones/model/filter-milestones';
import { Button } from '@/shared/ui/Button';

import { MilestoneFilterSegment } from './MilestoneFilterSegment';

interface MilestoneToolbarActionsProps {
  projectId: number;
  filter: MilestoneFilter;
  onFilterChange: (filter: MilestoneFilter) => void;
}

/**
 * 마일스톤 관리 툴바 오른쪽의 필터와 "새 마일스톤"을 그린다.
 *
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

  const counts = isError
    ? undefined
    : {
        all: milestones.length,
        open: filterMilestones({ milestones, filter: 'open' }).length,
        closed: filterMilestones({ milestones, filter: 'closed' }).length,
      };

  return (
    <div className="ml-auto flex items-center gap-2">
      <MilestoneFilterSegment
        filter={filter}
        counts={counts}
        onFilterChange={onFilterChange}
      />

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
