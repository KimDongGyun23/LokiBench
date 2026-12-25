import {
  dailyIssueChangesSchema,
  issueSchema,
  issueTrendsSchema,
  openIssueCountSchema,
} from '@lokibench/shared/contracts';

import { type IssueEntity, toIssueModel } from './issue.entity';
import {
  toDailyIssueChangesResponse,
  toIssueResponse,
  toIssueTrendsResponse,
  toOpenIssueCountResponse,
} from './issue.response';

// DB에서 읽은 닫힌 이슈 행
const CLOSED_ENTITY = {
  id: 7,
  projectId: 1,
  number: 3,
  title: '읽은 책 별점 입력',
  due: '2026-11-30',
  milestoneId: 2,
  status: 'DONE',
  statusChangedAt: '2026-11-22T09:05:00.000Z',
  createdAt: '2026-11-22T09:00:00.000Z',
  closedAt: '2026-11-22T09:05:00.000Z',
} satisfies IssueEntity;

describe('이슈 응답 모양', () => {
  test('JSON에는 날짜 타입이 없으므로 시각을 계약의 ISO 문자열로 바꾸고 마감 날짜는 그대로 둔다', () => {
    // Given: DB 행을 도메인으로 읽은 닫힌 이슈
    const issue = toIssueModel(CLOSED_ENTITY);

    // When
    const response = toIssueResponse(issue);

    // Then: 계약 스키마를 통과하고 DB에 있던 글자와 같음
    expect(issueSchema.parse(response)).toEqual({
      id: 7,
      projectId: 1,
      number: 3,
      title: '읽은 책 별점 입력',
      due: '2026-11-30',
      milestoneId: 2,
      status: 'DONE',
      statusChangedAt: '2026-11-22T09:05:00.000Z',
      createdAt: '2026-11-22T09:00:00.000Z',
      closedAt: '2026-11-22T09:05:00.000Z',
    });
  });

  test('미지정 이슈가 어느 마일스톤에 든 것으로 보이지 않도록 마일스톤이 없으면 null로 준다', () => {
    // Given
    const issue = toIssueModel({ ...CLOSED_ENTITY, milestoneId: null });

    // When
    const response = toIssueResponse(issue);

    // Then
    expect(response.milestoneId).toBeNull();
  });

  test('열린 이슈가 닫힌 것으로 보이지 않도록 닫은 시각이 없으면 null로 준다', () => {
    // Given
    const issue = toIssueModel({ ...CLOSED_ENTITY, status: 'TODO', closedAt: null });

    // When
    const response = toIssueResponse(issue);

    // Then
    expect(response.closedAt).toBeNull();
  });
});

describe('집계 응답 모양', () => {
  test('응답이 계약을 어기지 않도록 열린 이슈 수와 추이를 계약 스키마가 받는 모양으로 바꾼다', () => {
    // Given
    const trends = {
      weeks: Array.from({ length: 12 }, (_, index) => ({
        weekStart: `2026-10-${String(index + 1).padStart(2, '0')}`,
        createdCount: index,
        closedCount: 0,
      })),
      averageLeadDays: 1.5,
      dueComplianceRate: null,
      averageDwellDays: { TODO: 2, IN_PROGRESS: 1, IN_REVIEW: 0 },
    };

    // When
    const count = toOpenIssueCountResponse({ projectId: 2, count: 3 });
    const response = toIssueTrendsResponse(trends);

    // Then
    expect(openIssueCountSchema.parse(count)).toEqual({ projectId: 2, count: 3 });
    expect(issueTrendsSchema.parse(response)).toEqual(trends);
  });

  test('하루 변화는 계약 모양 그대로 나간다', () => {
    // Given
    const changes = {
      closed: [{ issueId: 1, statuses: ['IN_REVIEW' as const, 'DONE' as const], leadDays: 2 }],
      progressed: [{ issueId: 2, statuses: ['TODO' as const, 'IN_PROGRESS' as const] }],
      created: [{ issueId: 3, status: 'TODO' as const }],
    };

    // When
    const response = toDailyIssueChangesResponse(changes);

    // Then
    expect(dailyIssueChangesSchema.parse(response)).toEqual(changes);
  });
});
