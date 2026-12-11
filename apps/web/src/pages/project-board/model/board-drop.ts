import type { Issue } from '@lokibench/shared/contracts';
import {
  CLOSED_ISSUE_STATUS,
  ISSUE_BOARD_NEXT_STATUSES,
  type IssueStatus,
} from '@lokibench/shared/values';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';

// 카드를 열에 놓았을 때의 판단
export type DropVerdict = 'same' | 'allowed' | 'not-adjacent' | 'closed-lane-change';

// 놓기를 거부하는 판단
type RejectedDropVerdict = Exclude<DropVerdict, 'same' | 'allowed'>;

// 카드와 놓은 자리
interface JudgeDropParams {
  issue: Pick<Issue, 'status' | 'milestoneId'>;
  to: { status: IssueStatus; milestoneId: number | null };
}

/**
 * 카드를 놓은 자리로 옮길 수 있는지 판단한다.
 *
 * - 서버의 옮기기 규칙과 같은 순서로 본다 (닫힌 카드의 레인 바꾸기를 상태보다 먼저 막음)
 * - 같은 레인 같은 열이면 아무것도 바꾸지 않으므로 요청을 보내지 않게 `same`을 준다
 *
 * @param params.issue 끌고 있는 카드의 상태와 마일스톤
 * @param params.to 놓은 열의 상태와 레인의 마일스톤 (미지정이면 null)
 * @returns 놓기 판단
 */
export function judgeDrop({ issue, to }: JudgeDropParams): DropVerdict {
  const isLaneChanged = issue.milestoneId !== to.milestoneId;
  if (issue.status === CLOSED_ISSUE_STATUS && isLaneChanged) return 'closed-lane-change';

  if (issue.status === to.status) return isLaneChanged ? 'allowed' : 'same';
  if (!ISSUE_BOARD_NEXT_STATUSES[issue.status].includes(to.status)) return 'not-adjacent';
  return 'allowed';
}

// 거부 문구에 넣을 옮기려던 상태
interface DropRejectMessageParams {
  from: IssueStatus;
  to: IssueStatus;
}

// 놓기를 거부할 때 보일 문구
export const DROP_REJECT_MESSAGE: Record<
  RejectedDropVerdict,
  (params: DropRejectMessageParams) => string
> = {
  'not-adjacent': ({ from, to }) =>
    `${ISSUE_STATUS_LABEL[from]}에서 ${ISSUE_STATUS_LABEL[to]} 열로 바로 옮길 수 없습니다. 이웃한 상태로만 옮깁니다.`,
  'closed-lane-change': () => '닫힌 이슈는 다른 마일스톤으로 옮길 수 없습니다.',
};
