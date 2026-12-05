import {
  CLOSED_ISSUE_STATUS,
  ISSUE_STATUSES,
  type IssueStatus,
  REOPEN_ISSUE_STATUS,
} from '@lokibench/shared/values';

/**
 * 이슈 수정에서 고를 수 있는 상태를 정한다.
 *
 * - 끝난 이슈는 다시 열기만 할 수 있어 To do와 지금 상태만 고를 수 있다
 *
 * @param status 이슈의 지금 상태
 * @returns 고를 수 있는 상태 (정해진 상태 순서)
 */
export function getSelectableStatuses(status: IssueStatus): IssueStatus[] {
  if (status !== CLOSED_ISSUE_STATUS) return [...ISSUE_STATUSES];
  return ISSUE_STATUSES.filter((item) => item === status || item === REOPEN_ISSUE_STATUS);
}
