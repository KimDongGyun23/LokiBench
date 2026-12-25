import type { IssueStatus } from '@lokibench/shared/domain';

import type { StatusEvent } from './issue.model';
import { type DailyIssue, summarizeDailyIssueChanges, toDayRange } from './issue-daily-changes';

// 보는 날짜: 로컬 2026-10-25 일요일
const RANGE = toDayRange('2026-10-25');
const HOUR_MS = 60 * 60 * 1000;

// 그날 몇 시 몇 분(로컬)인지로 시각을 만듦
function at(hour: number, minute = 0): Date {
  return new Date(2026, 9, 25, hour, minute);
}

// 하루 변화에 쓰는 칸만 가진 이슈를 만듦 (정하지 않으면 며칠 전에 만든 이슈)
function dailyIssue(id: number, createdAt = new Date(2026, 9, 20, 9)): DailyIssue {
  return { id, createdAt };
}

let nextEventId = 1;

// 상태 변경 기록 한 줄을 만듦
function statusEvent(issueId: number, time: Date, from: IssueStatus, to: IssueStatus): StatusEvent {
  return { id: nextEventId++, issueId, at: time, kind: 'STATUS', from, to };
}

describe('하루 범위', () => {
  test('하루를 로컬 날짜로 자르도록 그날 0시부터 다음 날 0시까지를 준다', () => {
    expect(RANGE).toEqual({ start: new Date(2026, 9, 25), end: new Date(2026, 9, 26) });
  });
});

describe('닫음', () => {
  test('그날 닫은 이슈는 거쳐 온 상태와 함께 닫음에 한 줄로 나온다', () => {
    // Given
    const statusEvents = [statusEvent(1, at(10), 'IN_REVIEW', 'DONE')];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.closed).toEqual([{ issueId: 1, statuses: ['IN_REVIEW', 'DONE'], leadDays: 5 }]);
    expect(changes.progressed).toEqual([]);
  });

  test('보고에 같은 이슈가 두 번 나오지 않도록 그날 진행하다 닫은 이슈는 닫음에만 나온다', () => {
    // Given
    const statusEvents = [
      statusEvent(1, at(10), 'TODO', 'IN_PROGRESS'),
      statusEvent(1, at(15), 'IN_PROGRESS', 'DONE'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.closed).toEqual([
      { issueId: 1, statuses: ['TODO', 'IN_PROGRESS', 'DONE'], leadDays: 5 },
    ]);
    expect(changes.progressed).toEqual([]);
  });

  test('다시 닫은 일이 보고에서 빠지지 않도록 닫혀 있던 이슈를 열었다가 그날 다시 닫으면 닫음에 나온다', () => {
    // Given
    const statusEvents = [
      statusEvent(1, at(10), 'DONE', 'TODO'),
      statusEvent(1, at(15), 'TODO', 'DONE'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.closed).toEqual([
      { issueId: 1, statuses: ['DONE', 'TODO', 'DONE'], leadDays: 5 },
    ]);
  });

  test('처리일은 최소 1일이므로 만든 지 2시간 만에 닫으면 1일이다', () => {
    // Given
    const issues = [dailyIssue(1, at(9))];
    const statusEvents = [statusEvent(1, at(11), 'TODO', 'DONE')];

    // When
    const changes = summarizeDailyIssueChanges({ issues, statusEvents, range: RANGE });

    // Then
    expect(changes.closed[0]?.leadDays).toBe(1);
  });

  test('처리일은 일 단위로 반올림하므로 2.6일 만에 닫으면 3일이다', () => {
    // Given
    const closedAt = at(12);
    const issues = [dailyIssue(1, new Date(closedAt.getTime() - 2.6 * 24 * HOUR_MS))];
    const statusEvents = [statusEvent(1, closedAt, 'IN_PROGRESS', 'DONE')];

    // When
    const changes = summarizeDailyIssueChanges({ issues, statusEvents, range: RANGE });

    // Then
    expect(changes.closed[0]?.leadDays).toBe(3);
  });
});

describe('진행', () => {
  test('보고에 같은 이슈가 두 번 나오지 않도록 하루에 두 번 움직인 이슈는 한 줄로 나온다', () => {
    // Given
    const statusEvents = [
      statusEvent(1, at(10), 'TODO', 'IN_PROGRESS'),
      statusEvent(1, at(15), 'IN_PROGRESS', 'IN_REVIEW'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.progressed).toEqual([
      { issueId: 1, statuses: ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] },
    ]);
  });

  test('리뷰에서 되돌아와 다시 작업한 이슈가 빠지지 않도록 처음 상태로 돌아와도 진행 중이면 진행에 나온다', () => {
    // Given
    const statusEvents = [
      statusEvent(1, at(10), 'IN_PROGRESS', 'IN_REVIEW'),
      statusEvent(1, at(15), 'IN_REVIEW', 'IN_PROGRESS'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.progressed).toEqual([
      { issueId: 1, statuses: ['IN_PROGRESS', 'IN_REVIEW', 'IN_PROGRESS'] },
    ]);
  });

  test('다시 열어 진행한 이슈와 리뷰에서 되돌린 이슈도 진행에 나온다', () => {
    // Given
    const statusEvents = [
      statusEvent(1, at(10), 'DONE', 'IN_PROGRESS'),
      statusEvent(2, at(11), 'IN_REVIEW', 'IN_PROGRESS'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1), dailyIssue(2)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.progressed.map(({ issueId }) => issueId)).toEqual([1, 2]);
    expect(changes.closed).toEqual([]);
  });

  test('진행하지 않은 일을 보고에 올리지 않도록 그날 끝에 To do인 이슈는 어느 목록에도 없다', () => {
    // Given: 하나는 갔다가 돌아왔고, 하나는 되돌렸고, 하나는 다시 열었음
    const statusEvents = [
      statusEvent(1, at(10), 'TODO', 'IN_PROGRESS'),
      statusEvent(1, at(11), 'IN_PROGRESS', 'TODO'),
      statusEvent(2, at(12), 'IN_PROGRESS', 'TODO'),
      statusEvent(3, at(13), 'DONE', 'TODO'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1), dailyIssue(2), dailyIssue(3)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes).toEqual({ closed: [], progressed: [], created: [] });
  });
});

describe('새로 생김', () => {
  test('그날 만들고 움직이지 않은 이슈는 To do로 나온다', () => {
    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1, at(9))],
      statusEvents: [],
      range: RANGE,
    });

    // Then
    expect(changes.created).toEqual([{ issueId: 1, status: 'TODO' }]);
  });

  test('그날 만들어 그날 진행한 이슈는 그날 끝 상태로 나오고 진행에도 나온다', () => {
    // Given
    const statusEvents = [statusEvent(1, at(10), 'TODO', 'IN_PROGRESS')];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1, at(9))],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.created).toEqual([{ issueId: 1, status: 'IN_PROGRESS' }]);
    expect(changes.progressed).toEqual([{ issueId: 1, statuses: ['TODO', 'IN_PROGRESS'] }]);
  });

  test('하루를 로컬 날짜로 자르도록 밤 11시 반에 만든 이슈는 그날, 다음 날 0시 정각에 만든 이슈는 다음 날 것이다', () => {
    // Given
    const issues = [
      dailyIssue(1, at(23, 30)),
      dailyIssue(2, new Date(2026, 9, 26)),
      dailyIssue(3, new Date(2026, 9, 25)),
      dailyIssue(4, new Date(2026, 9, 24, 23, 59)),
    ];

    // When
    const changes = summarizeDailyIssueChanges({ issues, statusEvents: [], range: RANGE });

    // Then
    expect(changes.created.map(({ issueId }) => issueId)).toEqual([3, 1]);
  });
});

describe('순서', () => {
  test('하루의 흐름대로 읽히도록 닫음과 진행은 그날 마지막으로 움직인 시각이 이른 것부터 준다', () => {
    // Given: 1번은 먼저 움직이기 시작했지만 마지막 움직임은 가장 늦음
    const statusEvents = [
      statusEvent(1, at(9), 'TODO', 'IN_PROGRESS'),
      statusEvent(2, at(10), 'TODO', 'IN_PROGRESS'),
      statusEvent(4, at(11), 'IN_REVIEW', 'DONE'),
      statusEvent(3, at(12), 'IN_REVIEW', 'DONE'),
      statusEvent(1, at(16), 'IN_PROGRESS', 'IN_REVIEW'),
    ];

    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1), dailyIssue(2), dailyIssue(3), dailyIssue(4)],
      statusEvents,
      range: RANGE,
    });

    // Then
    expect(changes.progressed.map(({ issueId }) => issueId)).toEqual([2, 1]);
    expect(changes.closed.map(({ issueId }) => issueId)).toEqual([4, 3]);
  });

  test('새로 생김은 만든 시각이 이른 것부터, 같으면 id순으로 준다', () => {
    // Given
    const issues = [dailyIssue(3, at(9)), dailyIssue(2, at(9)), dailyIssue(1, at(14))];

    // When
    const changes = summarizeDailyIssueChanges({ issues, statusEvents: [], range: RANGE });

    // Then
    expect(changes.created.map(({ issueId }) => issueId)).toEqual([2, 3, 1]);
  });
});

describe('빈 날과 어긋난 기록', () => {
  test('아무 일도 없던 날은 세 목록이 모두 비어 있다', () => {
    // When
    const changes = summarizeDailyIssueChanges({
      issues: [dailyIssue(1)],
      statusEvents: [],
      range: RANGE,
    });

    // Then
    expect(changes).toEqual({ closed: [], progressed: [], created: [] });
  });

  test('목록 전체가 깨지지 않도록 이슈를 찾을 수 없는 기록은 건너뛴다', () => {
    // Given
    const statusEvents = [statusEvent(9, at(10), 'IN_REVIEW', 'DONE')];

    // When
    const changes = summarizeDailyIssueChanges({ issues: [], statusEvents, range: RANGE });

    // Then
    expect(changes.closed).toEqual([]);
  });
});
