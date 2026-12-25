import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { server } from '@/test/server';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T03:00:00.000Z' },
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
 * 테스트용 이슈를 만든다. 정하지 않은 칸은 마일스톤 없는 할 일 상태의 빈 값이다.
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

// 서버 순서 (열린 것은 마감 빠른 순, 마감 없는 것은 뒤)
export const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '책 고르기', due: '2026-12-10' }),
  buildMilestone({ id: 8, title: '서평 쓰기' }),
];

export const ISSUES: Issue[] = [
  buildIssue({ id: 1, title: '소설 세 권 고르기', milestoneId: 7, due: '2026-12-08' }),
  buildIssue({
    id: 2,
    title: '도서관 예약',
    milestoneId: 7,
    status: 'DONE',
    closedAt: '2026-11-03T03:00:00.000Z',
  }),
  buildIssue({ id: 3, title: '읽을 책 목록 정리', status: 'IN_PROGRESS' }),
];

// 서버가 줄 마일스톤과 이슈
interface ServeBoardParams {
  milestones?: Milestone[];
  issues?: Issue[];
}

/**
 * 보드 하나를 그리는 데 서버가 줄 값을 정한다.
 */
export function serveBoard({ milestones = MILESTONES, issues = ISSUES }: ServeBoardParams = {}) {
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', () => HttpResponse.json(milestones)),
    http.get('/api/issues', () => HttpResponse.json(issues)),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
  );
}
