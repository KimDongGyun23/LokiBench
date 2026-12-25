import {
  dailyIssueChangesSchema,
  type Issue as IssueResponse,
  issueSchema,
  issueTrendsSchema,
  openIssueCountSchema,
} from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { toIssue } from '@/entities/issue/lib/to-issue';
import { apiRequest } from '@/shared/api/api-client';

// 캐시에는 서버가 준 문자열을 그대로 두고 화면이 꺼낼 때 바꿈 (함수를 밖에 두어야 캐시가 그대로일 때 다시 바꾸지 않음)
const selectIssues = (responses: IssueResponse[]) => responses.map(toIssue);

// 이슈 조회 설정 모음
export const issueQueries = {
  all: () => ['issues'] as const,
  openCounts: () =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'open-counts'],
      queryFn: () => apiRequest('/issues/open-counts', z.array(openIssueCountSchema)),
    }),
  listAll: () =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'list'],
      queryFn: () => apiRequest('/issues', z.array(issueSchema)),
      select: selectIssues,
    }),
  trends: () =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'trends'],
      queryFn: () => apiRequest('/issues/trends', issueTrendsSchema),
    }),
  dailyChanges: (date: string) =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'daily-changes', date],
      queryFn: () => apiRequest(`/issues/daily-changes?date=${date}`, dailyIssueChangesSchema),
    }),
  list: (projectId: number) =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'list', projectId],
      queryFn: () => apiRequest(`/issues?projectId=${projectId}`, z.array(issueSchema)),
      select: selectIssues,
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'detail', id],
      queryFn: () => apiRequest(`/issues/${id}`, issueSchema),
      select: toIssue,
    }),
};
