import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import type { Milestone } from '@/entities/milestone/model/types';

// 마일스톤 관리 표의 필터 탭
export type MilestoneFilter = 'all' | 'open' | 'closed';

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
  if (filter === 'open') return milestones.filter((milestone) => !isMilestoneClosed(milestone));
  if (filter === 'closed') return milestones.filter(isMilestoneClosed);
  return milestones;
}
