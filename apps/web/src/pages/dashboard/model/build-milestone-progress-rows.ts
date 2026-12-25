import type { Issue } from '@/entities/issue/model/schema';
import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import { summarizeMilestoneIssues } from '@/entities/milestone/lib/summarize-milestone-issues';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';

// 진행률 카드의 한 줄
export interface MilestoneProgressRow {
  milestone: Milestone;
  project: Project;
  doneCount: number;
  totalCount: number;
}

interface BuildMilestoneProgressRowsParams {
  milestones: Milestone[];
  issues: Issue[];
  projects: Project[];
}

/**
 * 모든 프로젝트의 열린 마일스톤을 진행률 카드의 줄로 만든다.
 *
 * - 서버가 보낸 순서(마감 빠른 순) 그대로 둔다
 * - 프로젝트를 찾지 못한 마일스톤은 뺀다 (목록을 받는 사이에 프로젝트가 바뀐 경우)
 *
 * @param params.milestones 모든 마일스톤
 * @param params.issues 모든 이슈
 * @param params.projects 모든 프로젝트
 * @returns 진행률 줄
 */
export function buildMilestoneProgressRows({
  milestones,
  issues,
  projects,
}: BuildMilestoneProgressRowsParams): MilestoneProgressRow[] {
  const openMilestones = milestones.filter((milestone) => !isMilestoneClosed(milestone));

  const progressRows = openMilestones.flatMap((milestone) => {
    const project = projects.find(({ id }) => id === milestone.projectId);
    if (project === undefined) return [];

    const { doneCount, totalCount } = summarizeMilestoneIssues({
      issues,
      milestoneId: milestone.id,
    });
    return [{ milestone, project, doneCount, totalCount }];
  });

  return progressRows;
}
