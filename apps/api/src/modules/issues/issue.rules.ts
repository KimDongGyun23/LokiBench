import {
  CLOSED_ISSUE_STATUS,
  INITIAL_ISSUE_STATUS,
  isIssueClosed,
  type IssueStatus,
} from '@lokibench/shared/domain';

import { DomainError } from '@/errors/domain-error';
import type { MilestoneGuard } from '@/modules/milestones/milestone.model';

import type {
  CreateIssueInput,
  Issue,
  IssueChanges,
  NewIssue,
  NewStatusEvent,
} from './issue.model';

// 새 이슈를 만들 때 넘기는 값
interface BuildNewIssueParams {
  input: CreateIssueInput;
  // 저장소가 트랜잭션 안에서 매긴 전역 번호
  number: number;
}

/**
 * 만들기 요청으로 저장 전의 새 이슈를 정한다.
 *
 * - 새 이슈는 할 일 상태의 열린 이슈이고, 만든 시각과 상태가 바뀐 시각은 요청 시각이다
 *
 * @param params.input 만들기 요청
 * @param params.number 매긴 이슈 번호
 * @returns 저장 전의 새 이슈
 */
export function buildNewIssue({ input, number }: BuildNewIssueParams): NewIssue {
  const { projectId, title, due, milestoneId, now } = input;
  return {
    projectId,
    number,
    title,
    due,
    milestoneId,
    status: INITIAL_ISSUE_STATUS,
    statusChangedAt: now,
    createdAt: now,
    closedAt: null,
  };
}

// 수정 요청을 이슈에 적용한 결과
export type IssueUpdateResult =
  { kind: 'unchanged' } | { kind: 'changed'; issue: Issue; event: NewStatusEvent | null };

/**
 * 수정 요청을 이슈에 적용해 저장할 이슈와 남길 이력을 정한다.
 *
 * - 닫힌 이슈는 상태만 바꿀 수 있고, 지금과 다른 제목, 마감, 마일스톤이 섞여 있으면 요청을 통째로 거부한다
 * - 마일스톤을 넣어도 되는지는 여기서 보지 않는다 (저장소가 트랜잭션 안에서 assertIssueFitsMilestone으로 봄)
 * - 상태는 어느 상태로든 옮길 수 있다 (닫힌 이슈도 어느 열린 상태로든 다시 엶)
 * - 지금과 같은 값만 들어 있으면 바뀐 것이 없다고 답해 아무것도 저장하지 않게 한다
 *
 * @param issue 지금 저장돼 있는 이슈
 * @param changes 바꾸려는 칸
 * @param now 수정 시각
 * @returns 바뀐 것이 없다는 답, 또는 바뀐 이슈와 상태가 바뀌었을 때의 이력
 * @throws {DomainError} ISSUE_CLOSED
 */
export function applyIssueUpdate(
  issue: Issue,
  changes: IssueChanges,
  now: Date,
): IssueUpdateResult {
  const title = changes.title ?? issue.title;
  const due = changes.due === undefined ? issue.due : changes.due;
  const milestoneId = changes.milestoneId === undefined ? issue.milestoneId : changes.milestoneId;
  const status = changes.status ?? issue.status;

  const isContentChanged =
    title !== issue.title || due !== issue.due || milestoneId !== issue.milestoneId;
  const isStatusChanged = status !== issue.status;
  const isClosed = isIssueClosed(issue);

  // 닫힌 이슈는 제목, 마감, 마일스톤을 바꿀 수 없음
  if (isClosed && isContentChanged) throw new DomainError('ISSUE_CLOSED');

  // 지금과 같은 값만 왔으면 아무것도 저장하지 않음
  if (!isContentChanged && !isStatusChanged) return { kind: 'unchanged' };

  // 제목, 마감, 마일스톤만 바뀌면 이력을 남기지 않음
  if (!isStatusChanged) {
    return { kind: 'changed', issue: { ...issue, title, due, milestoneId }, event: null };
  }

  return {
    kind: 'changed',
    issue: withStatus({ ...issue, title, due, milestoneId }, status, now),
    event: { at: now, from: issue.status, to: status },
  };
}

// 마일스톤에 들어가도 되는지 볼 때 넘기는 값
interface IssueMilestoneFit {
  // 판단에는 프로젝트와 상태만 쓰므로 저장 전의 새 이슈도 넘길 수 있음
  issue: Pick<Issue, 'projectId' | 'status'>;
  guard: MilestoneGuard | null;
}

/**
 * 저장하려는 이슈가 그 마일스톤에 들어가도 되는지 판단한다.
 *
 * - 저장소가 쓰기 트랜잭션 안에서 읽은 마일스톤 상태로 부른다 (마일스톤이 없는 이슈면 부르지 않음)
 * - "열린 이슈가 닫힌 마일스톤에 있음" 하나로 넣기와 다시 열기를 모두 막는다
 *   (닫힌 이슈는 마일스톤을 바꿀 수 없어서 닫힌 마일스톤에 닫힌 이슈를 새로 넣는 길은 없음)
 *
 * @param params.issue 저장하려는 이슈의 프로젝트와 상태 (바뀐 뒤의 값)
 * @param params.guard 이슈가 가리키는 마일스톤의 상태 (없거나 지웠으면 null)
 * @throws {DomainError} MILESTONE_NOT_FOUND, MILESTONE_PROJECT_MISMATCH, MILESTONE_CLOSED
 */
export function assertIssueFitsMilestone({ issue, guard }: IssueMilestoneFit): void {
  // 없거나 지운 마일스톤에는 넣을 수 없음
  if (!guard) throw new DomainError('MILESTONE_NOT_FOUND');

  // 다른 프로젝트의 마일스톤에는 넣을 수 없음
  if (guard.projectId !== issue.projectId) throw new DomainError('MILESTONE_PROJECT_MISMATCH');

  // 닫힌 마일스톤에는 열린 이슈를 둘 수 없음
  if (guard.isClosed && !isIssueClosed(issue)) {
    throw new DomainError('MILESTONE_CLOSED');
  }
}

/**
 * 이슈의 상태를 바꾸고 상태에 딸린 시각을 맞춘다.
 *
 * - 닫힌 상태로 가면 닫은 시각을 그 시각으로 적고, 열린 상태로 가면 비운다
 *
 * @param issue 상태를 바꿀 이슈
 * @param status 새 상태
 * @param at 상태를 바꾼 시각
 * @returns 새 상태의 이슈
 */
function withStatus(issue: Issue, status: IssueStatus, at: Date): Issue {
  const { id, projectId, number, title, due, milestoneId, createdAt } = issue;
  const base = {
    id,
    projectId,
    number,
    title,
    due,
    milestoneId,
    createdAt,
    statusChangedAt: at,
  };

  if (status === CLOSED_ISSUE_STATUS) return { ...base, status, closedAt: at };
  return { ...base, status, closedAt: null };
}
