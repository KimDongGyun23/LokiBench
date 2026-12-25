import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/**
 * 테스트에서 api 서버를 대신하는 MSW 서버.
 *
 * - 실제 api를 띄우지 않고, fetch가 나간 뒤의 요청을 가로채 정해 둔 응답을 돌려준다
 * - 응답은 테스트마다 `server.use(http.get('/api/...', ...))`로 정한다
 * - 정하지 않은 요청은 실패로 처리하고, 테스트가 끝나면 정한 응답을 지운다 (setup.ts)
 * - 여러 화면이 늘 함께 부르는 목록(열린 이슈 수, 이슈, 마일스톤, 추이)은 기본으로 빈 값을 준다 (테스트가 정하면 그 응답이 먼저)
 */
// 생성과 닫음이 없는 12주 추이 (대시보드가 늘 부름)
const EMPTY_TRENDS = {
  weeks: Array.from({ length: 12 }, (_, index) => ({
    weekStart: new Date(Date.UTC(2026, 8, 21 + 7 * index)).toISOString().slice(0, 10),
    createdCount: 0,
    closedCount: 0,
  })),
  averageLeadDays: null,
  dueComplianceRate: null,
  averageDwellDays: { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0 },
};

export const server = setupServer(
  http.get('/api/issues/open-counts', () => HttpResponse.json([])),
  http.get('/api/issues/trends', () => HttpResponse.json(EMPTY_TRENDS)),
  http.get('/api/issues', () => HttpResponse.json([])),
  http.get('/api/milestones', () => HttpResponse.json([])),
);
