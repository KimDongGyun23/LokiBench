import { CLOSED_ISSUE_STATUS, type IssueStatus } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import { toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import type { Milestone } from '@/entities/milestone/model/types';
import type { MilestoneKey } from '@/entities/milestone/model/types';

// 보드의 레인 하나
export interface BoardLane {
  key: MilestoneKey;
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
 * 레인 하나에 든 이슈를 상태별 열로 나눈다.
 *
 * - 열 안은 상태가 바뀐 시각 순으로 다시 놓는다 (카드를 옮기면 캐시의 시각만 바뀌고 목록 순서는 그대로라서)
 */
function buildLane(key: MilestoneKey, milestone: Milestone | null, issues: Issue[]): BoardLane {
  const ordered = [...issues].sort(
    (a, b) => a.statusChangedAt.getTime() - b.statusChangedAt.getTime() || a.id - b.id,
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
 * - 열린 마일스톤 레인, 미지정 레인, 닫힌 마일스톤 레인 순으로 두고, 각 묶음 안은 서버가 보낸 순서 그대로다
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
      toMilestoneKey(milestone.id),
      milestone,
      issues.filter((issue) => issue.milestoneId === milestone.id),
    );

  const openLanes = milestones.filter((milestone) => !isMilestoneClosed(milestone)).map(toLane);
  const closedLanes = shouldIncludeClosed ? milestones.filter(isMilestoneClosed).map(toLane) : [];

  const unassignedIssues = issues.filter((issue) => issue.milestoneId === null);
  const unassignedLanes =
    unassignedIssues.length === 0 ? [] : [buildLane(toMilestoneKey(null), null, unassignedIssues)];

  return [...openLanes, ...unassignedLanes, ...closedLanes];
}
