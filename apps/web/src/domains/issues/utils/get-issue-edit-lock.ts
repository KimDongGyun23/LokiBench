import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/values';

// 잠김을 정할 때 넘기는 값
interface GetIssueEditLockParams {
  issue: Issue;
  milestones: Milestone[];
}

// 이슈를 고칠 때 잠기는 범위
interface IssueEditLock {
  // 끝난 이슈라 상태 말고는 잠김
  isDone: boolean;
  // 든 마일스톤이 닫혀 상태까지 잠김 (닫히지 않았으면 없음)
  closedMilestone: Milestone | undefined;
}

/**
 * 이슈 수정에서 무엇이 잠기는지 정한다.
 *
 * - 끝난 이슈는 상태만 고칠 수 있다
 * - 닫힌 마일스톤의 이슈는 다시 열 수 없어 상태까지 잠긴다
 *
 * @param params.issue 고칠 이슈
 * @param params.milestones 이슈 프로젝트의 마일스톤
 * @returns 잠기는 범위
 */
export function getIssueEditLock({ issue, milestones }: GetIssueEditLockParams): IssueEditLock {
  const milestone = milestones.find(({ id }) => id === issue.milestoneId);
  const isMilestoneClosed = milestone !== undefined && milestone.closedAt !== null;

  return {
    isDone: issue.status === CLOSED_ISSUE_STATUS,
    closedMilestone: isMilestoneClosed ? milestone : undefined,
  };
}
