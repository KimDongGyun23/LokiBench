import { ISSUE_STATUSES, type IssueStatus } from '@lokibench/shared/values';

import { DROP_REJECT_MESSAGE, type DropVerdict, judgeDrop } from './board-drop';

// 같은 레인에서 상태끼리 옮길 때의 판단 (행이 지금 상태, 열이 놓은 상태)
const SAME_LANE_TABLE: Record<IssueStatus, Record<IssueStatus, DropVerdict>> = {
  TODO: { TODO: 'same', IN_PROGRESS: 'allowed', IN_REVIEW: 'not-adjacent', DONE: 'not-adjacent' },
  IN_PROGRESS: { TODO: 'allowed', IN_PROGRESS: 'same', IN_REVIEW: 'allowed', DONE: 'not-adjacent' },
  IN_REVIEW: { TODO: 'not-adjacent', IN_PROGRESS: 'allowed', IN_REVIEW: 'same', DONE: 'allowed' },
  DONE: { TODO: 'allowed', IN_PROGRESS: 'not-adjacent', IN_REVIEW: 'not-adjacent', DONE: 'same' },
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

  test('다른 레인이어도 상태 규칙은 같도록 이웃 아닌 열에 놓으면 거부한다', () => {
    expect(
      judgeDrop({
        issue: { status: 'TODO', milestoneId: null },
        to: { status: 'DONE', milestoneId: 2 },
      }),
    ).toBe('not-adjacent');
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

describe('놓기 거부 문구', () => {
  test('왜 막혔는지 알도록 이웃 아닌 열은 옮기려던 두 상태를 문구에 담는다', () => {
    expect(DROP_REJECT_MESSAGE['not-adjacent']({ from: 'TODO', to: 'DONE' })).toBe(
      'To do에서 Done 열로 바로 옮길 수 없습니다. 이웃한 상태로만 옮깁니다.',
    );
  });

  test('닫힌 이슈를 다른 레인에 놓으면 마일스톤을 바꿀 수 없다고 알린다', () => {
    expect(DROP_REJECT_MESSAGE['closed-lane-change']({ from: 'DONE', to: 'DONE' })).toBe(
      '닫힌 이슈는 다른 마일스톤으로 옮길 수 없습니다.',
    );
  });
});
