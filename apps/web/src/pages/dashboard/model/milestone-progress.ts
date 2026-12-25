import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';

import { summarizeMilestoneIssues } from '@/entities/milestone/lib/summarize-milestone-issues';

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
 * - 마감 빠른 순, 마감 없는 것은 맨 뒤, 같으면 id 순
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
  const openMilestones = milestones
    .filter(({ closedAt }) => closedAt === null)
    .sort((a, b) => {
      if (a.due !== b.due) {
        if (a.due === null) return 1;
        if (b.due === null) return -1;
        return a.due.localeCompare(b.due);
      }
      return a.id - b.id;
    });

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
