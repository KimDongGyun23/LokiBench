import type { Issue, IssueTrends, Milestone } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { server } from '@/test/server';
import { PROJECTS } from '@/test/test-data';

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
