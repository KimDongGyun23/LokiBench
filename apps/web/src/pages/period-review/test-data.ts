import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { server } from '@/test/server';
import { PROJECTS } from '@/test/test-data';

// 서버가 줄 값
interface ServePeriodReviewParams {
  issues?: Issue[];
  milestones?: Milestone[];
}

/**
 * 주간, 월간 화면이 부르는 조회의 가짜 응답을 깐다.
 */
export function servePeriodReview({ issues = [], milestones = [] }: ServePeriodReviewParams = {}) {
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', () => HttpResponse.json(milestones)),
    http.get('/api/issues', () => HttpResponse.json(issues)),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
  );
}
