import { issueSchema, issueTrendsSchema, openIssueCountSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { apiRequest } from '@/shared/api/api-client';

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
    }),
  trends: () =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'trends'],
      queryFn: () => apiRequest('/issues/trends', issueTrendsSchema),
    }),
  list: (projectId: number) =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'list', projectId],
      queryFn: () => apiRequest(`/issues?projectId=${projectId}`, z.array(issueSchema)),
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: [...issueQueries.all(), 'detail', id],
      queryFn: () => apiRequest(`/issues/${id}`, issueSchema),
    }),
};
