import { issueSchema, issueTrendsSchema, openIssueCountSchema } from '@lokibench/shared/contracts';

import type { IssueEntity } from './issue.entity';
import {
  toIssueEntityUpdate,
  toIssueEventModel,
  toIssueModel,
  toIssueResponse,
  toIssueTrendsResponse,
  toOpenIssueCountModel,
  toOpenIssueCountResponse,
} from './issue.mapper';
import type { IssueEventEntity } from './issue-event.entity';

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

// DB에서 읽은 상태 변경 이력 행
const STATUS_EVENT_ENTITY = {
  id: 9,
  issueId: 7,
  at: '2026-11-22T09:01:00.000Z',
  kind: 'STATUS',
  payload: '{"from":"TODO","to":"IN_PROGRESS"}',
} satisfies IssueEventEntity;

describe('도메인 이슈 모양', () => {
  test('도메인이 시각으로 바로 계산하도록 DB의 ISO 문자열을 Date로 바꾸고 마감 날짜는 그대로 둔다', () => {
    // When
    const issue = toIssueModel(CLOSED_ENTITY);

    // Then
    expect(issue).toEqual({
      id: 7,
      projectId: 1,
      number: 3,
      title: '읽은 책 별점 입력',
      due: '2026-11-30',
      milestoneId: 2,
      status: 'DONE',
      statusChangedAt: new Date('2026-11-22T09:05:00.000Z'),
      createdAt: new Date('2026-11-22T09:00:00.000Z'),
      closedAt: new Date('2026-11-22T09:05:00.000Z'),
    });
  });

  test('DB를 직접 고쳐 깨진 행을 바로 찾도록 시각으로 읽을 수 없으면 행 id와 열 이름을 담아 던진다', () => {
    // Given: 시각으로 읽을 수 없는 created_at
    const entity = { ...CLOSED_ENTITY, createdAt: '' };

    // When
    const attempt = () => toIssueModel(entity);

    // Then
    expect(attempt).toThrow('issues.created_at 시각 형식이 잘못됨: id=7');
  });

  test('닫은 시각 없는 닫힌 이슈가 규칙 계산에 들어가지 않도록 닫힌 상태인데 닫은 시각이 없으면 던진다', () => {
    // Given
    const entity = { ...CLOSED_ENTITY, closedAt: null };

    // When
    const attempt = () => toIssueModel(entity);

    // Then
    expect(attempt).toThrow('issues.status와 closed_at이 어긋남: id=7');
  });

  test('열린 이슈가 닫힌 것으로 세어지지 않도록 닫히지 않은 상태인데 닫은 시각이 있으면 던진다', () => {
    // Given
    const entity: IssueEntity = { ...CLOSED_ENTITY, status: 'IN_REVIEW' };

    // When
    const attempt = () => toIssueModel(entity);

    // Then
    expect(attempt).toThrow('issues.status와 closed_at이 어긋남: id=7');
  });
});

describe('도메인 이슈 이력 모양', () => {
  test('이전 상태와 새 상태를 바로 쓰도록 상태 변경 이력의 JSON에서 이전 상태와 새 상태를 꺼내 준다', () => {
    // When
    const event = toIssueEventModel(STATUS_EVENT_ENTITY);

    // Then
    expect(event).toEqual({
      id: 9,
      issueId: 7,
      at: new Date('2026-11-22T09:01:00.000Z'),
      kind: 'STATUS',
      from: 'TODO',
      to: 'IN_PROGRESS',
    });
  });

  test('깨진 이력이 엉뚱한 상태로 읽히지 않도록 상태 변경 이력에 새 상태가 빠져 있으면 행 id를 담아 던진다', () => {
    // Given
    const entity = { ...STATUS_EVENT_ENTITY, payload: '{"from":"TODO"}' };

    // When
    const attempt = () => toIssueEventModel(entity);

    // Then
    expect(attempt).toThrow('issue_events.payload 형식이 잘못됨: id=9');
  });

  test('JSON 오류 대신 깨진 행을 알리도록 상태 변경 이력이 JSON으로 읽히지 않아도 같은 오류로 던진다', () => {
    // Given
    const entity = { ...STATUS_EVENT_ENTITY, payload: 'TODO에서 진행 중으로' };

    // When
    const attempt = () => toIssueEventModel(entity);

    // Then
    expect(attempt).toThrow('issue_events.payload 형식이 잘못됨: id=9');
  });
});

describe('열린 이슈 수 모양', () => {
  test('화면이 수를 숫자로 쓰도록 세어 읽은 행을 프로젝트 id와 수로 준다', () => {
    // When
    const count = toOpenIssueCountModel({ projectId: 1, count: 2 });

    // Then
    expect(count).toEqual({ projectId: 1, count: 2 });
  });

  test('글자로 된 수가 화면까지 가지 않도록 수가 숫자가 아니면 읽은 행을 담아 던진다', () => {
    // When
    const attempt = () => toOpenIssueCountModel({ projectId: 1, count: '2' });

    // Then
    expect(attempt).toThrow('열린 이슈 수 행 형식이 잘못됨: {"projectId":1,"count":"2"}');
  });
});

describe('이슈 UPDATE 칸', () => {
  test('DB에서 다시 읽었을 때 같은 순간이 되도록 닫힌 이슈의 시각을 저장 형식의 ISO 글자로 바꾼다', () => {
    // Given: DB 행을 도메인으로 읽은 닫힌 이슈
    const issue = toIssueModel(CLOSED_ENTITY);

    // When
    const update = toIssueEntityUpdate(issue);

    // Then: 바뀌지 않는 칸은 빠지고 시각은 읽기 전과 같은 글자임
    expect(update).toEqual({
      title: '읽은 책 별점 입력',
      due: '2026-11-30',
      milestoneId: 2,
      status: 'DONE',
      statusChangedAt: '2026-11-22T09:05:00.000Z',
      closedAt: '2026-11-22T09:05:00.000Z',
    });
  });
});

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
});
