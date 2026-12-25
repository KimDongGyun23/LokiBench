import type { Milestone } from '@/entities/milestone/model/types';

/**
 * 마일스톤이 닫혔는지 판단한다.
 *
 * @param milestone 닫은 시각을 가진 마일스톤
 * @returns 닫은 시각이 있으면 true
 */
export function isMilestoneClosed({ closedAt }: Pick<Milestone, 'closedAt'>): boolean {
  return closedAt !== null;
}
