import { matchPath } from 'react-router';

import type { IssueDialogTarget } from '@/entities/issue/model/issue-dialog';
import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';
import { parseUrlId } from '@/shared/lib/parse-url-id';

interface ResolveNewIssueTargetParams {
  // 지금 보고 있는 화면의 주소
  pathname: string;
  // 사이드바 순서의 프로젝트
  projects: Pick<Project, 'id'>[];
  // 이미 받아 둔 마일스톤을 id로 읽음 (받지 못했으면 undefined)
  readMilestone: (
    milestoneId: number,
  ) => Pick<Milestone, 'id' | 'projectId' | 'closedAt'> | undefined;
  lastCreatedProjectId: number | null;
}

/**
 * 지금 화면에서 새 이슈 창을 열 때 처음 고를 프로젝트와 마일스톤을 정한다.
 *
 * - 프로젝트 화면(보드, 테이블)에서는 그 프로젝트
 * - 마일스톤 상세에서는 그 마일스톤의 프로젝트와 그 마일스톤 (닫힌 마일스톤이면 프로젝트만)
 * - 그 밖에는 마지막으로 이슈를 만든 프로젝트, 없거나 지워졌으면 첫 프로젝트
 *
 * @param params.pathname 지금 화면의 주소
 * @param params.projects 모든 프로젝트
 * @param params.readMilestone 받아 둔 마일스톤을 읽는 함수
 * @param params.lastCreatedProjectId 마지막으로 이슈를 만든 프로젝트
 * @returns 열 새 이슈 창, 프로젝트가 하나도 없으면 null
 */
export function resolveNewIssueTarget({
  pathname,
  projects,
  readMilestone,
  lastCreatedProjectId,
}: ResolveNewIssueTargetParams): Extract<IssueDialogTarget, { kind: 'new' }> | null {
  const hasProject = (projectId: number | undefined) => projects.some(({ id }) => id === projectId);

  const viewedProjectId = parseUrlId(
    matchPath({ path: '/projects/:projectId', end: false }, pathname)?.params.projectId,
  );
  if (viewedProjectId !== undefined && hasProject(viewedProjectId)) {
    return { kind: 'new', projectId: viewedProjectId, milestoneId: null };
  }

  const viewedMilestoneId = parseUrlId(
    matchPath('/milestones/:milestoneId', pathname)?.params.milestoneId,
  );
  const milestone = viewedMilestoneId === undefined ? undefined : readMilestone(viewedMilestoneId);
  if (milestone !== undefined && hasProject(milestone.projectId)) {
    return {
      kind: 'new',
      projectId: milestone.projectId,
      milestoneId: isMilestoneClosed(milestone) ? null : milestone.id,
    };
  }

  const projectId =
    lastCreatedProjectId !== null && hasProject(lastCreatedProjectId)
      ? lastCreatedProjectId
      : projects.at(0)?.id;

  return projectId === undefined ? null : { kind: 'new', projectId, milestoneId: null };
}
