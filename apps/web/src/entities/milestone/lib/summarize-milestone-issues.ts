import type { Issue } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS, type IssueStatus } from '@lokibench/shared/values';

// 이슈 상자에 놓는 상태 순서 (할 일부터 위에 둠)
const STATUS_ORDER: Record<IssueStatus, number> = {
  TODO: 0,
  IN_PROGRESS: 1,
  IN_REVIEW: 2,
  DONE: 3,
};

// 요약할 이슈와 마일스톤
interface SummarizeMilestoneIssuesParams {
  issues: Issue[];
  milestoneId: number;
}

// 마일스톤 하나의 이슈 요약
export interface MilestoneIssueSummary {
  doneCount: number;
  totalCount: number;
  openIssueNumbers: number[];
  orderedIssues: Issue[];
}

/**
 * 프로젝트의 이슈 중 마일스톤 하나에 든 것을 모아 진행 칸, 버튼 흐림, 이슈 상자에 쓸 값으로 요약한다.
 *
 * @param params.issues 프로젝트의 이슈 전부
 * @param params.milestoneId 요약할 마일스톤 id
 * @returns 완료 수, 전체 수, 열린 이슈 번호, 놓을 순서대로 늘어놓은 이슈
 */
export function summarizeMilestoneIssues({
  issues,
  milestoneId,
}: SummarizeMilestoneIssuesParams): MilestoneIssueSummary {
  const ownIssues = issues.filter((issue) => issue.milestoneId === milestoneId);
  const orderedIssues = ownIssues.sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      a.statusChangedAt.localeCompare(b.statusChangedAt) ||
      a.id - b.id,
  );
  const openIssueNumbers = ownIssues
    .flatMap((issue) => (issue.status === CLOSED_ISSUE_STATUS ? [] : [issue.number]))
    .sort((a, b) => a - b);

  return {
    doneCount: ownIssues.length - openIssueNumbers.length,
    totalCount: ownIssues.length,
    openIssueNumbers,
    orderedIssues,
  };
}
