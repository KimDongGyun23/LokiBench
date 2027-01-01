import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { server } from '@/test/server';
import { PROJECTS } from '@/test/test-data';

// 서버가 줄 값
interface ServeAppParams {
  projects?: Project[];
  issues?: Issue[];
  milestones?: Milestone[];
}

/**
 * 어느 화면을 열어도 되도록 이슈, 마일스톤, 프로젝트 조회의 가짜 응답을 깐다.
 *
 * - 목록은 프로젝트로 거른 조회에도 같은 목록에서 걸러 준다
 */
export function serveApp({
  projects = PROJECTS,
  issues = [],
  milestones = [],
}: ServeAppParams = {}) {
  // 프로젝트로 거른 조회면 그 프로젝트의 것만 줌
  const filterByProject = <Item extends { projectId: number }>(items: Item[], request: Request) => {
    const projectId = new URL(request.url).searchParams.get('projectId');
    return projectId === null
      ? items
      : items.filter((item) => String(item.projectId) === projectId);
  };

  server.use(
    http.get('/api/projects', () => HttpResponse.json(projects)),
    http.get('/api/milestones', ({ request }) =>
      HttpResponse.json(filterByProject(milestones, request)),
    ),
    http.get('/api/milestones/:id', ({ params }) =>
      HttpResponse.json(milestones.find(({ id }) => String(id) === params.id)),
    ),
    http.get('/api/issues', ({ request }) => HttpResponse.json(filterByProject(issues, request))),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
  );
}
