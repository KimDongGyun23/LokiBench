import type { Issue as IssueResponse } from '@lokibench/shared/contracts';
import { compareIssueStatus, isIssueClosed } from '@lokibench/shared/domain';

// 요약에 쓰는 이슈 칸 (받은 이슈를 그대로 돌려주도록 나머지 칸은 묻지 않음)
type SummaryFields = Pick<IssueResponse, 'milestoneId' | 'status' | 'number'>;

// 요약할 이슈와 마일스톤
interface SummarizeMilestoneIssuesParams<Issue extends SummaryFields> {
  issues: Issue[];
  milestoneId: number;
}

// 마일스톤 하나의 이슈 요약
export interface MilestoneIssueSummary<Issue extends SummaryFields> {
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
export function summarizeMilestoneIssues<Issue extends SummaryFields>({
  issues,
  milestoneId,
}: SummarizeMilestoneIssuesParams<Issue>): MilestoneIssueSummary<Issue> {
  const ownIssues = issues.filter((issue) => issue.milestoneId === milestoneId);
  // 같은 상태 안은 서버가 보낸 순서(상태가 바뀐 시각 순)를 그대로 둠 (정렬은 순서를 지킴)
  const orderedIssues = ownIssues.sort((a, b) => compareIssueStatus(a.status, b.status));
  const openIssueNumbers = ownIssues
    .flatMap((issue) => (isIssueClosed(issue) ? [] : [issue.number]))
    .sort((a, b) => a - b);

  return {
    doneCount: ownIssues.length - openIssueNumbers.length,
    totalCount: ownIssues.length,
    openIssueNumbers,
    orderedIssues,
  };
}
