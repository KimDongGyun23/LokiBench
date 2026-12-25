import type { Issue as IssueResponse } from '@lokibench/shared/contracts';

import type { Issue } from '@/entities/issue/model/schema';

/**
 * 서버가 준 이슈를 화면이 쓰는 이슈로 바꾼다.
 *
 * - 시각(상태 바꾼 시각, 만든 시각, 닫은 시각)만 Date로 바꾸고, 날짜인 마감은 문자열 그대로 둔다
 *
 * @param response 서버 응답의 이슈
 * @returns 화면이 쓰는 이슈
 */
export function toIssue(response: IssueResponse): Issue {
  return {
    ...response,
    statusChangedAt: new Date(response.statusChangedAt),
    createdAt: new Date(response.createdAt),
    closedAt: response.closedAt === null ? null : new Date(response.closedAt),
  };
}
