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

// 진행, 검토 중인 이슈를 멈춘 것으로 보는 체류일 (이 날수 이상)
export const STALLED_ISSUE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

// 처리일 계산에 쓰는 시각
interface CalculateLeadDaysParams {
  createdAt: Date;
  closedAt: Date;
}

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

/**
 * 이슈를 만들고 닫기까지 걸린 날수를 구한다.
 *
 * - 일 단위로 반올림한다
 * - 만든 날 닫아도 0일이 되지 않게 최소 1일이다
 *
 * @param params 만든 시각과 닫은 시각
 * @returns 처리일 (1 이상의 정수)
 */
export function calculateLeadDays({ createdAt, closedAt }: CalculateLeadDaysParams): number {
  return Math.max(1, Math.round((closedAt.getTime() - createdAt.getTime()) / DAY_MS));
}
