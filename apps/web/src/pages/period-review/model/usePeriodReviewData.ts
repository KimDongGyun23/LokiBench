import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';

import { pickStalledIssues, type StalledIssueRow } from './pick-stalled-issues';
import type { ReviewPeriod } from './review-period';
import { type PeriodSummary, summarizePeriod } from './summarize-period';

// 주간, 월간 화면이 그릴 것 (받지 못함, 받는 중, 다 받음)
export type PeriodReviewData =
  | { status: 'error'; isRetrying: boolean; retry: () => void }
  | { status: 'pending' }
  | {
      status: 'ready';
      summary: PeriodSummary;
      // 바로 앞 기간의 집계
      previous: PeriodSummary;
      // 7일 이상 멈춘 이슈 (기준 시각을 넘겼을 때만 있고, 아니면 null)
      stalledRows: StalledIssueRow[] | null;
    };

interface UsePeriodReviewDataParams {
  period: ReviewPeriod;
  previousPeriod: ReviewPeriod;
  // 멈춘 이슈를 고를 기준 시각 (멈춘 이슈를 보이지 않을 때는 null)
  stalledAt: Date | null;
}

/**
 * 주간, 월간 화면에 필요한 것을 받아, 화면이 그릴 상태 하나로 돌려준다.
 *
 * - 이슈, 마일스톤, 프로젝트를 모두 받아야 ready다
 * - 받은 목록으로 기간을 세므로 기간을 옮겨도 새로 받지 않는다
 * - 목록과 기간이 그대로면 다시 세지 않으므로, 기간은 렌더마다 새로 만들지 않은 값을 넘겨야 한다
 * - 받은 목록이 있으면 다시 받기에 실패해도 error로 바꾸지 않는다 (보던 화면을 그대로 둠)
 * - retry는 받지 못한 것만 다시 받는다
 *
 * @param params.period 보고 있는 기간
 * @param params.previousPeriod 바로 앞 기간
 * @param params.stalledAt 멈춘 이슈를 고를 기준 시각
 * @returns 화면 상태와 그 상태에서 쓸 값
 */
export function usePeriodReviewData({
  period,
  previousPeriod,
  stalledAt,
}: UsePeriodReviewDataParams): PeriodReviewData {
  const issuesQuery = useQuery(issueQueries.listAll());
  const milestonesQuery = useQuery(milestoneQueries.listAll());
  const projectsQuery = useQuery(projectQueries.list());
  const queries = [issuesQuery, milestonesQuery, projectsQuery];

  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  const { data: projects } = projectsQuery;
  // 수정 창을 여닫는 것처럼 목록과 기간이 그대로인 렌더에서는 다시 세지 않음
  const counted = useMemo(() => {
    if (issues === undefined || milestones === undefined || projects === undefined) {
      return undefined;
    }

    return {
      summary: summarizePeriod({ period, issues, milestones, projects }),
      previous: summarizePeriod({ period: previousPeriod, issues, milestones, projects }),
      stalledRows:
        stalledAt === null ? null : pickStalledIssues({ issues, projects, now: stalledAt }),
    };
  }, [issues, milestones, projects, period, previousPeriod, stalledAt]);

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

  return counted === undefined ? { status: 'pending' } : { status: 'ready', ...counted };
}
