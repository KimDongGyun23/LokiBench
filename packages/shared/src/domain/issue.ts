// 이슈 상태 목록 (순서가 보드의 열 순서)
export const ISSUE_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

// 닫힌 이슈의 상태
export const CLOSED_ISSUE_STATUS = 'DONE' satisfies IssueStatus;
export type ClosedIssueStatus = typeof CLOSED_ISSUE_STATUS;

// 닫히지 않은 이슈가 가질 수 있는 상태
export type OpenIssueStatus = Exclude<IssueStatus, ClosedIssueStatus>;

// 새로 만든 이슈가 처음 갖는 상태
export const INITIAL_ISSUE_STATUS = 'TODO' satisfies OpenIssueStatus;

// 이슈 규칙을 어겼을 때 알리는 오류 코드
export const ISSUE_ERROR_CODES = ['ISSUE_NOT_FOUND', 'ISSUE_CLOSED'] as const;
export type IssueErrorCode = (typeof ISSUE_ERROR_CODES)[number];

// 이슈 제목 최대 길이
export const ISSUE_TITLE_MAX_LENGTH = 200;

/**
 * 이슈가 닫혔는지 판단한다.
 *
 * - 닫힘은 상태 DONE 하나로만 본다 (닫은 시각은 판단에 쓰지 않음)
 *
 * @param issue 상태를 가진 이슈
 * @returns 닫혔으면 true
 */
export function isIssueClosed({ status }: { status: IssueStatus }): boolean {
  return status === CLOSED_ISSUE_STATUS;
}

/**
 * 두 상태 중 앞에 놓을 것을 정한다 (할 일, 진행, 검토, 완료 순).
 *
 * @param a 비교할 상태
 * @param b 비교할 상태
 * @returns a가 앞이면 음수, 뒤면 양수, 같으면 0
 */
export function compareIssueStatus(a: IssueStatus, b: IssueStatus): number {
  return ISSUE_STATUSES.indexOf(a) - ISSUE_STATUSES.indexOf(b);
}
