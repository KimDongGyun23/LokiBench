import type { Milestone as MilestoneResponse } from '@lokibench/shared/contracts';

import type { Milestone } from '@/entities/milestone/model/types';

/**
 * 서버가 준 마일스톤을 화면이 쓰는 마일스톤으로 바꾼다.
 *
 * - 시각(만든 시각, 닫은 시각)만 Date로 바꾸고, 날짜인 시작일과 마감은 문자열 그대로 둔다
 *
 * @param response 서버 응답의 마일스톤
 * @returns 화면이 쓰는 마일스톤
 */
export function toMilestone(response: MilestoneResponse): Milestone {
  return {
    ...response,
    createdAt: new Date(response.createdAt),
    closedAt: response.closedAt === null ? null : new Date(response.closedAt),
  };
}
