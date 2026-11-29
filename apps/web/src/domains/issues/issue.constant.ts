import type { ErrorCode } from '@lokibench/shared/contracts';
import type { IssueStatus } from '@lokibench/shared/values';

// 화면에 보일 상태 이름
export const ISSUE_STATUS_LABEL: Record<IssueStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  DONE: 'Done',
};

// 이슈 저장과 되돌리기가 거부됐을 때 코드별로 보일 문구
export const ISSUE_ERROR_MESSAGES: Partial<Record<ErrorCode, string>> = {
  ISSUE_NOT_FOUND: '이슈를 찾을 수 없습니다.',
  ISSUE_CLOSED: '끝난 이슈는 상태만 바꿀 수 있습니다.',
  ISSUE_TRANSITION_NOT_ALLOWED: '이 상태로 바꿀 수 없습니다.',
  MILESTONE_NOT_FOUND: '마일스톤을 찾을 수 없습니다.',
  MILESTONE_CLOSED: '닫힌 마일스톤에는 이슈를 넣을 수 없습니다.',
  MILESTONE_PROJECT_MISMATCH: '다른 프로젝트의 마일스톤에는 넣을 수 없습니다.',
  PROJECT_NOT_FOUND: '프로젝트를 찾을 수 없습니다.',
};
