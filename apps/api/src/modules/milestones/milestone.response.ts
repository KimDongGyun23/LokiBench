import type { Milestone as MilestoneResponse } from '@lokibench/shared/contracts';

import type { Milestone } from './milestone.model';

/**
 * 도메인 마일스톤을 계약의 응답 모양으로 바꾼다.
 *
 * - JSON에는 날짜 타입이 없어서 시각을 UTC ISO 문자열로 바꾼다
 *
 * @param milestone 도메인 마일스톤
 * @returns 응답에 그대로 실을 마일스톤
 */
export function toMilestoneResponse(milestone: Milestone): MilestoneResponse {
  return {
    id: milestone.id,
    projectId: milestone.projectId,
    title: milestone.title,
    startDate: milestone.startDate,
    due: milestone.due,
    background: milestone.background,
    solution: milestone.solution,
    expectedEffect: milestone.expectedEffect,
    memo: milestone.memo,
    createdAt: milestone.createdAt.toISOString(),
    closedAt: milestone.closedAt?.toISOString() ?? null,
  };
}
