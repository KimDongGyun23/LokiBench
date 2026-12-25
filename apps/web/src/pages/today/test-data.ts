import type { DailyIssueChanges, Issue, Milestone } from '@lokibench/shared/contracts';
import { http, HttpResponse } from 'msw';

import { server } from '@/test/server';
import { PROJECTS } from '@/test/test-data';

// 아무 일도 없던 날
export const NO_CHANGES: DailyIssueChanges = { closed: [], progressed: [], created: [] };

// 서버가 줄 값 (날짜별 값은 YYYY-MM-DD를 키로 둠)
interface ServeTodayParams {
  issues?: Issue[];
  milestones?: Milestone[];
  changesByDate?: Record<string, DailyIssueChanges>;
  memosByDate?: Record<string, string>;
}

/**
 * 오늘 화면이 부르는 조회의 가짜 응답을 깐다. 정하지 않은 날짜는 빈 하루와 빈 메모를 준다.
 */
export function serveToday({
  issues = [],
  milestones = [],
  changesByDate = {},
  memosByDate = {},
}: ServeTodayParams = {}) {
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', () => HttpResponse.json(milestones)),
    http.get('/api/issues', () => HttpResponse.json(issues)),
    http.get('/api/issues/daily-changes', ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? '';
      return HttpResponse.json(changesByDate[date] ?? NO_CHANGES);
    }),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
    http.get('/api/daily-memos/:date', ({ params }) => {
      const date = String(params.date);
      return HttpResponse.json({ date, text: memosByDate[date] ?? '' });
    }),
  );
}
