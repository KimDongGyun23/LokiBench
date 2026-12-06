import type { Milestone } from '@lokibench/shared/contracts';

import type { MilestoneFilter } from '@/entities/milestone/model/types';

// 필터로 거를 마일스톤
interface FilterMilestonesParams {
  milestones: Milestone[];
  filter: MilestoneFilter;
}

/**
 * 마일스톤을 필터에 맞는 것만 남긴다.
 *
 * @param params.milestones 거를 마일스톤 (받은 순서)
 * @param params.filter 고른 필터
 * @returns 필터에 맞는 마일스톤 (받은 순서 그대로)
 */
export function filterMilestones({ milestones, filter }: FilterMilestonesParams): Milestone[] {
  if (filter === 'all') return milestones;

  const isClosedWanted = filter === 'closed';
  return milestones.filter((milestone) => (milestone.closedAt !== null) === isClosedWanted);
}

// 필터별로 셀 마일스톤
interface CountMilestonesByFilterParams {
  milestones: Milestone[];
}

/**
 * 필터마다 맞는 마일스톤 수를 센다.
 *
 * @param params.milestones 셀 마일스톤
 * @returns 필터별 개수
 */
export function countMilestonesByFilter({
  milestones,
}: CountMilestonesByFilterParams): Record<MilestoneFilter, number> {
  return {
    all: milestones.length,
    open: filterMilestones({ milestones, filter: 'open' }).length,
    closed: filterMilestones({ milestones, filter: 'closed' }).length,
  };
}
