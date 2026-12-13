import { type Issue, issueSchema } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/values';
import type { z } from 'zod';

// 열이 끌기 data로 싣는 놓을 자리 (상태와 레인의 마일스톤, 미지정 레인이면 null)
export const dropTargetSchema = issueSchema.pick({ status: true, milestoneId: true });
export type DropTarget = z.infer<typeof dropTargetSchema>;

// 카드를 열에 놓았을 때의 판단
export type DropVerdict = 'same' | 'allowed' | 'closed-lane-change';

// 놓기를 거부하는 판단
type RejectedDropVerdict = Exclude<DropVerdict, 'same' | 'allowed'>;

// 카드와 놓은 자리
interface JudgeDropParams {
  issue: Pick<Issue, 'status' | 'milestoneId'>;
  to: DropTarget;
}

/**
 * 카드를 놓은 자리로 옮길 수 있는지 판단한다.
 *
 * - 상태는 어느 열로든 옮기고, 닫힌 카드만 다른 레인으로 못 간다 (서버의 수정 규칙과 같음)
 * - 같은 레인 같은 열이면 아무것도 바꾸지 않으므로 요청을 보내지 않게 `same`을 준다
 *
 * @param params.issue 끌고 있는 카드의 상태와 마일스톤
 * @param params.to 놓은 열의 상태와 레인의 마일스톤 (미지정이면 null)
 * @returns 놓기 판단
 */
export function judgeDrop({ issue, to }: JudgeDropParams): DropVerdict {
  const isLaneChanged = issue.milestoneId !== to.milestoneId;
  if (issue.status === CLOSED_ISSUE_STATUS && isLaneChanged) return 'closed-lane-change';
  if (issue.status === to.status && !isLaneChanged) return 'same';
  return 'allowed';
}

// 놓기를 거부할 때 보일 문구
export const DROP_REJECT_MESSAGE: Record<RejectedDropVerdict, string> = {
  'closed-lane-change': '닫힌 이슈는 다른 마일스톤으로 옮길 수 없습니다.',
};
