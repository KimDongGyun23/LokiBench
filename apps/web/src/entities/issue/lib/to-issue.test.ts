import type { Issue as IssueResponse } from '@lokibench/shared/contracts';

import { issueModelSchema } from '@/entities/issue/model/schema';

import { toIssue } from './to-issue';

// 서버가 준 닫힌 이슈
const RESPONSE: IssueResponse = {
  id: 4,
  projectId: 2,
  number: 1,
  title: '카드 내역 옮기기',
  due: '2026-11-10',
  milestoneId: null,
  status: 'DONE',
  statusChangedAt: '2026-11-03T03:00:00.000Z',
  createdAt: '2026-11-01T03:00:00.000Z',
  closedAt: '2026-11-03T03:00:00.000Z',
};

describe('서버가 준 이슈를 화면용으로 바꾸기', () => {
  test('화면이 시각을 문자열이 아닌 Date로 다루도록 시각 칸을 같은 순간의 Date로 바꾼다', () => {
    // When
    const issue = toIssue(RESPONSE);

    // Then
    expect(issue.statusChangedAt).toEqual(new Date(Date.UTC(2026, 10, 3, 3)));
    expect(issue.createdAt).toEqual(new Date(Date.UTC(2026, 10, 1, 3)));
    expect(issue.closedAt).toEqual(new Date(Date.UTC(2026, 10, 3, 3)));
  });

  test('열린 이슈를 닫힌 것으로 읽지 않도록 닫은 시각이 없으면 null로 둔다', () => {
    expect(toIssue({ ...RESPONSE, status: 'TODO', closedAt: null }).closedAt).toBeNull();
  });

  test('날짜에 시각과 시간대가 붙지 않도록 마감은 문자열 그대로 둔다', () => {
    expect(toIssue(RESPONSE).due).toBe('2026-11-10');
  });

  test('보드가 끌고 있는 카드를 읽을 수 있도록 바꾼 이슈가 화면용 스키마를 통과한다', () => {
    expect(issueModelSchema.safeParse(toIssue(RESPONSE)).success).toBe(true);
  });
});
