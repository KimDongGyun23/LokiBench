import { ISSUE_STATUSES, type IssueStatus } from '@lokibench/shared/domain';

import { toIssue } from '@/entities/issue/lib/to-issue';

import { type DropVerdict, judgeDrop, readDraggedIssue } from './board-drop';

// 같은 레인에서 상태끼리 옮길 때의 판단 (행이 지금 상태, 열이 놓은 상태)
const SAME_LANE_TABLE: Record<IssueStatus, Record<IssueStatus, DropVerdict>> = {
  TODO: { TODO: 'same', IN_PROGRESS: 'allowed', IN_REVIEW: 'allowed', DONE: 'allowed' },
  IN_PROGRESS: { TODO: 'allowed', IN_PROGRESS: 'same', IN_REVIEW: 'allowed', DONE: 'allowed' },
  IN_REVIEW: { TODO: 'allowed', IN_PROGRESS: 'allowed', IN_REVIEW: 'same', DONE: 'allowed' },
  DONE: { TODO: 'allowed', IN_PROGRESS: 'allowed', IN_REVIEW: 'allowed', DONE: 'same' },
};

const SAME_LANE_CASES = ISSUE_STATUSES.flatMap((from) =>
  ISSUE_STATUSES.map((to) => ({ from, to, verdict: SAME_LANE_TABLE[from][to] })),
);

describe('같은 레인에서 놓기', () => {
  test.each(SAME_LANE_CASES)(
    '서버와 같은 규칙으로 막도록 $from 카드를 $to 열에 놓으면 $verdict',
    ({ from, to, verdict }) => {
      expect(
        judgeDrop({ issue: { status: from, milestoneId: 1 }, to: { status: to, milestoneId: 1 } }),
      ).toBe(verdict);
    },
  );
});

describe('다른 레인에 놓기', () => {
  test('상태는 그대로 두고 마일스톤만 바꿀 수 있도록 열린 카드를 다른 레인의 같은 열에 놓으면 허용한다', () => {
    expect(
      judgeDrop({
        issue: { status: 'IN_PROGRESS', milestoneId: 1 },
        to: { status: 'IN_PROGRESS', milestoneId: null },
      }),
    ).toBe('allowed');
  });

  test('상태와 마일스톤을 한 번에 바꿀 수 있도록 열린 카드를 다른 레인의 다른 열에 놓으면 허용한다', () => {
    expect(
      judgeDrop({
        issue: { status: 'TODO', milestoneId: null },
        to: { status: 'DONE', milestoneId: 2 },
      }),
    ).toBe('allowed');
  });

  test.each(ISSUE_STATUSES)(
    '끝난 일의 기록이 바뀌지 않도록 닫힌 카드를 다른 레인의 %s 열에 놓으면 상태와 상관없이 거부한다',
    (to) => {
      expect(
        judgeDrop({
          issue: { status: 'DONE', milestoneId: 1 },
          to: { status: to, milestoneId: 2 },
        }),
      ).toBe('closed-lane-change');
    },
  );
});

describe('끌고 있는 카드 읽기', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // 화면이 받은 뒤의 이슈 (카드가 끌기 data로 싣는 값)
  const CARD = toIssue({
    id: 4,
    projectId: 2,
    number: 1,
    title: '카드 내역 옮기기',
    due: null,
    milestoneId: null,
    status: 'TODO',
    statusChangedAt: '2026-11-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
    closedAt: null,
  });

  test('카드를 옮길 수 있도록 카드가 실은 화면용 이슈를 그대로 읽는다', () => {
    expect(readDraggedIssue(CARD)).toEqual(CARD);
  });

  test('끌지 않을 때는 아무것도 읽지 않고 알리지도 않는다', () => {
    // Given
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Then
    expect(readDraggedIssue(undefined)).toBeNull();
    expect(logError).not.toHaveBeenCalled();
  });

  test('끌기가 이유 없이 멈춘 것처럼 보이지 않도록 실린 값이 이슈 모양이 아니면 콘솔에 남긴다', () => {
    // Given: 시각이 Date가 아닌 서버 응답 모양
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = { ...CARD, createdAt: '2026-11-01T00:00:00.000Z' };

    // Then
    expect(readDraggedIssue(response)).toBeNull();
    expect(logError).toHaveBeenCalledOnce();
  });
});
