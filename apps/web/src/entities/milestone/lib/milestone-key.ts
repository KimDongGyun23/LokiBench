import { z } from 'zod';

import type { MilestoneKey } from '@/entities/milestone/model/types';

// 마일스톤 키 검사 (글자 틀은 숫자의 범위를 보지 않아 id가 양수인지 따로 봄)
export const milestoneKeySchema = z.union([
  z.literal('none'),
  z.templateLiteral(['m', z.number().int()]).refine((key) => Number(key.slice(1)) > 0),
]);

/**
 * 마일스톤 id를 키로 바꾼다.
 *
 * @param milestoneId 마일스톤 id (미지정이면 null)
 * @returns 마일스톤은 m{id}, 미지정은 none
 */
export function toMilestoneKey(milestoneId: number | null): MilestoneKey {
  return milestoneId === null ? 'none' : `m${milestoneId}`;
}

/**
 * 키를 마일스톤 id로 되돌린다.
 *
 * @param key 마일스톤 키
 * @returns 마일스톤 id (미지정이면 null)
 */
export function fromMilestoneKey(key: MilestoneKey): number | null {
  return key === 'none' ? null : Number(key.slice(1));
}
