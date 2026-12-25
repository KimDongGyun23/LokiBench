import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';

import { toIssue } from '@/entities/issue/lib/to-issue';
import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { toProject } from '@/entities/project/lib/to-project';

export const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T03:00:00.000Z' },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T03:00:00.000Z' },
  { id: 3, name: '블로그', color: 'rose', createdAt: '2026-10-03T03:00:00.000Z' },
];

/**
 * 테스트용 마일스톤을 만든다. 정하지 않은 칸은 빈 값이고 프로젝트는 독서 기록이다.
 */
export function buildMilestone(
  fields: Partial<Milestone> & Pick<Milestone, 'id' | 'title'>,
): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 테스트용 이슈를 만든다. 정하지 않은 칸은 독서 기록의 마일스톤 없는 할 일이다.
 */
export function buildIssue(fields: Partial<Issue> & Pick<Issue, 'id' | 'title'>): Issue {
  return {
    projectId: 1,
    number: fields.id,
    due: null,
    milestoneId: null,
    status: 'TODO',
    statusChangedAt: '2026-11-01T03:00:00.000Z',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

// 화면이 받은 뒤의 프로젝트 (시각이 Date)
export const PROJECT_MODELS = PROJECTS.map((project) => toProject(project));

/**
 * 화면이 받은 뒤의 마일스톤을 만든다. (서버 응답 모양으로 만든 뒤 시각을 Date로 바꿈)
 */
export function buildMilestoneModel(fields: Parameters<typeof buildMilestone>[0]) {
  return toMilestone(buildMilestone(fields));
}

/**
 * 화면이 받은 뒤의 이슈를 만든다. (서버 응답 모양으로 만든 뒤 시각을 Date로 바꿈)
 */
export function buildIssueModel(fields: Parameters<typeof buildIssue>[0]) {
  return toIssue(buildIssue(fields));
}
