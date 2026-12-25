import { useQuery } from '@tanstack/react-query';

import { dailyMemoQueries } from '@/entities/daily-memo/api/query-options';
import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';
import { dayjs } from '@/shared/lib/dayjs';

import { buildTodayRows, type TodayRow, type TodayRows } from './build-today-rows';
import { pickDueByTomorrow } from './pick-due-by-tomorrow';

// 내일까지 마감 목록의 한 줄
export interface DueRow extends Pick<TodayRow, 'issue' | 'project' | 'milestone'> {
  // 마감일 (YYYY-MM-DD)
  due: string;
}

// 오늘 화면이 그릴 것 (받지 못함, 받는 중, 다 받음)
export type TodayData =
  | { status: 'error'; isRetrying: boolean; retry: () => void }
  | { status: 'pending' }
  | {
      status: 'ready';
      rows: TodayRows;
      // 내일까지 마감인 이슈 (오늘을 볼 때만 있고, 지난 날을 볼 때는 null)
      dueRows: DueRow[] | null;
      // 서버에 저장돼 있는 그날 메모
      savedMemo: string;
    };

interface UseTodayDataParams {
  // 보고 있는 날짜 (YYYY-MM-DD)
  date: string;
  // 오늘 (YYYY-MM-DD)
  today: string;
}

/**
 * 오늘 화면에 필요한 것을 받아, 화면이 그릴 상태 하나로 돌려준다.
 *
 * - 하루 변화, 이슈, 마일스톤, 프로젝트, 메모를 모두 받아야 ready다
 * - 받은 목록이 있으면 다시 받기에 실패해도 error로 바꾸지 않는다 (보던 화면을 그대로 둠)
 * - retry는 받지 못한 것만 다시 받는다
 * - 내일까지 마감은 지금 기준 목록이라 오늘을 볼 때만 만든다
 *
 * @param params.date 보고 있는 날짜
 * @param params.today 오늘
 * @returns 화면 상태와 그 상태에서 쓸 값
 */
export function useTodayData({ date, today }: UseTodayDataParams): TodayData {
  const changesQuery = useQuery(issueQueries.dailyChanges(date));
  const issuesQuery = useQuery(issueQueries.listAll());
  const milestonesQuery = useQuery(milestoneQueries.listAll());
  const projectsQuery = useQuery(projectQueries.list());
  const memoQuery = useQuery(dailyMemoQueries.detail(date));
  const queries = [changesQuery, issuesQuery, milestonesQuery, projectsQuery, memoQuery];

  if (queries.some((query) => query.data === undefined && query.isError)) {
    return {
      status: 'error',
      isRetrying: queries.some((query) => query.isFetching),
      retry: () => {
        for (const query of queries) {
          if (query.isError) void query.refetch();
        }
      },
    };
  }

  const { data: changes } = changesQuery;
  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  const { data: projects } = projectsQuery;
  const { data: memo } = memoQuery;
  if (
    changes === undefined ||
    issues === undefined ||
    milestones === undefined ||
    projects === undefined ||
    memo === undefined
  ) {
    return { status: 'pending' };
  }

  const dueRows =
    date === today
      ? pickDueByTomorrow({ issues, today: dayjs(today).toDate() }).flatMap((issue) => {
          const project = projects.find(({ id }) => id === issue.projectId);
          if (project === undefined || issue.due === null) return [];
          const milestone = milestones.find(({ id }) => id === issue.milestoneId) ?? null;
          return [{ issue, project, milestone, due: issue.due }];
        })
      : null;

  return {
    status: 'ready',
    rows: buildTodayRows({ changes, issues, projects, milestones }),
    dueRows,
    savedMemo: memo.text,
  };
}
