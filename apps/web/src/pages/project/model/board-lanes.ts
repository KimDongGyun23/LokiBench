import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS, type IssueStatus } from '@lokibench/shared/values';

// 레인을 가리키는 키 (마일스톤은 m{id}, 미지정은 none)
export type LaneKey = `m${number}` | 'none';

// 보드의 레인 하나
export interface BoardLane {
  key: LaneKey;
  // null이면 미지정 레인
  milestone: Milestone | null;
  // 열 안은 상태가 바뀐 시각 순 (같으면 id 순)
  columns: Record<IssueStatus, Issue[]>;
  doneCount: number;
  totalCount: number;
}

// 레인으로 묶을 마일스톤과 이슈
interface BuildBoardLanesParams {
  milestones: Milestone[];
  issues: Issue[];
  // 닫힌 마일스톤 레인도 만들지 (기본은 만들지 않음)
  shouldIncludeClosed?: boolean;
}

/**
 * 열린 마일스톤을 마감 빠른 순으로 놓는다.
 *
 * - 마감 없는 것은 뒤에 두고, 마감이 같거나 없으면 만든 순으로 놓는다
 */
function compareOpenLaneMilestones(a: Milestone, b: Milestone): number {
  if (a.due !== b.due) {
    if (a.due === null) return 1;
    if (b.due === null) return -1;
    return a.due.localeCompare(b.due);
  }
  return a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
}

/**
 * 닫힌 마일스톤을 최근에 닫은 순으로 놓는다. (같으면 id 순)
 */
function compareClosedLaneMilestones(a: Milestone, b: Milestone): number {
  return (b.closedAt ?? '').localeCompare(a.closedAt ?? '') || a.id - b.id;
}

/**
 * 레인 하나에 든 이슈를 상태별 열로 나눈다.
 */
function buildLane(key: LaneKey, milestone: Milestone | null, issues: Issue[]): BoardLane {
  const ordered = [...issues].sort(
    (a, b) => a.statusChangedAt.localeCompare(b.statusChangedAt) || a.id - b.id,
  );
  const columns: Record<IssueStatus, Issue[]> = {
    TODO: [],
    IN_PROGRESS: [],
    IN_REVIEW: [],
    DONE: [],
  };
  for (const issue of ordered) columns[issue.status].push(issue);

  return {
    key,
    milestone,
    columns,
    doneCount: columns[CLOSED_ISSUE_STATUS].length,
    totalCount: issues.length,
  };
}

/**
 * 마일스톤과 이슈를 보드의 레인으로 묶는다.
 *
 * - 열린 마일스톤 레인, 미지정 레인, 닫힌 마일스톤 레인 순으로 둔다
 * - 미지정 이슈가 없으면 미지정 레인을 만들지 않는다
 *
 * @param params.milestones 프로젝트의 마일스톤 전부
 * @param params.issues 프로젝트의 이슈 전부
 * @param params.shouldIncludeClosed 닫힌 마일스톤 레인도 만들지
 * @returns 그릴 순서대로 늘어놓은 레인
 */
export function buildBoardLanes({
  milestones,
  issues,
  shouldIncludeClosed = false,
}: BuildBoardLanesParams): BoardLane[] {
  const toLane = (milestone: Milestone) =>
    buildLane(
      `m${milestone.id}`,
      milestone,
      issues.filter((issue) => issue.milestoneId === milestone.id),
    );

  const openLanes = milestones
    .filter((milestone) => milestone.closedAt === null)
    .sort(compareOpenLaneMilestones)
    .map(toLane);
  const closedLanes = shouldIncludeClosed
    ? milestones
        .filter((milestone) => milestone.closedAt !== null)
        .sort(compareClosedLaneMilestones)
        .map(toLane)
    : [];

  const unassignedIssues = issues.filter((issue) => issue.milestoneId === null);
  const unassignedLanes =
    unassignedIssues.length === 0 ? [] : [buildLane('none', null, unassignedIssues)];

  return [...openLanes, ...unassignedLanes, ...closedLanes];
}
