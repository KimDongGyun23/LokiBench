import type { Issue, IssueTrends, Milestone, Project } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { toIssue } from '@/entities/issue/lib/to-issue';
import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { toProject } from '@/entities/project/lib/to-project';
import { server } from '@/test/server';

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

/**
 * 생성과 닫음이 모두 0인 12주 추이를 만든다. 정한 칸만 바꾼다.
 */
export function buildTrends(fields: Partial<IssueTrends> = {}): IssueTrends {
  const weeks = Array.from({ length: 12 }, (_, index) => {
    const weekStart = new Date(2026, 8, 21 + 7 * index);
    const month = String(weekStart.getMonth() + 1).padStart(2, '0');
    const day = String(weekStart.getDate()).padStart(2, '0');
    return { weekStart: `2026-${month}-${day}`, createdCount: 0, closedCount: 0 };
  });

  return {
    weeks,
    averageLeadDays: null,
    dueComplianceRate: null,
    averageDwellDays: { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0 },
    ...fields,
  };
}

// 서버가 줄 값
interface ServeDashboardParams {
  milestones?: Milestone[];
  issues?: Issue[];
  trends?: IssueTrends;
}

/**
 * 대시보드를 그리는 데 서버가 줄 값을 정한다.
 */
export function serveDashboard({
  milestones = [],
  issues = [],
  trends = buildTrends(),
}: ServeDashboardParams = {}) {
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', () => HttpResponse.json(milestones)),
    http.get('/api/issues', () => HttpResponse.json(issues)),
    http.get('/api/issues/trends', () => HttpResponse.json(trends)),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
  );
}
