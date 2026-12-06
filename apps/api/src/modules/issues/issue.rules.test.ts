import type { OpenIssueStatus } from '@lokibench/shared/values';

import type { ClosedIssue, OpenIssue } from './issue.model';
import { applyIssueMove, applyIssueUpdate, assertIssueFitsMilestone } from './issue.rules';

const CREATED_AT = new Date('2026-11-20T09:00:00.000Z');
const CLOSED_AT = new Date('2026-11-21T09:00:00.000Z');
const NOW = new Date('2026-11-22T09:00:00.000Z');

// 주어진 상태의 열린 이슈를 만듦
function openIssue(status: OpenIssueStatus = 'TODO'): OpenIssue {
  return {
    id: 1,
    projectId: 1,
    number: 1,
    title: '읽은 책 별점 입력',
    due: '2026-11-30',
    milestoneId: null,
    status,
    statusChangedAt: CREATED_AT,
    createdAt: CREATED_AT,
    closedAt: null,
  };
}

// CLOSED_AT에 닫힌 이슈를 만듦
function closedIssue(): ClosedIssue {
  return { ...openIssue(), status: 'DONE', statusChangedAt: CLOSED_AT, closedAt: CLOSED_AT };
}

describe('상태 이동', () => {
  test('보드에서 열을 건너뛰어 옮길 수 있도록 열린 이슈는 인접하지 않은 상태로도 옮긴다', () => {
    // When
    const result = applyIssueUpdate(openIssue('TODO'), { status: 'IN_REVIEW' }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { status: 'IN_REVIEW' } });
  });

  test('언제 닫았는지 남기기 위해 DONE으로 옮기면 닫은 시각을 그 시각으로 적는다', () => {
    // When
    const result = applyIssueUpdate(openIssue('IN_PROGRESS'), { status: 'DONE' }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { status: 'DONE', closedAt: NOW } });
  });

  test('다시 연 이슈가 닫힌 것으로 세어지지 않도록 DONE에서 TODO로 옮기면 닫은 시각을 비운다', () => {
    // When
    const result = applyIssueUpdate(closedIssue(), { status: 'TODO' }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { status: 'TODO', closedAt: null } });
  });

  test('다시 여는 길을 하나로 두기 위해 DONE에서 TODO가 아닌 상태로는 옮기지 못한다', () => {
    // When
    const attempt = () => applyIssueUpdate(closedIssue(), { status: 'IN_PROGRESS' }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_TRANSITION_NOT_ALLOWED' }));
  });
});

describe('수정 적용', () => {
  test('상태 흐름을 나중에 셀 수 있도록 상태를 바꾸면 이력과 바꾼 시각을 함께 남긴다', () => {
    // When
    const result = applyIssueUpdate(openIssue('TODO'), { status: 'IN_PROGRESS' }, NOW);

    // Then
    expect(result).toEqual({
      kind: 'changed',
      issue: { ...openIssue('IN_PROGRESS'), statusChangedAt: NOW },
      event: { at: NOW, from: 'TODO', to: 'IN_PROGRESS' },
    });
  });

  test('제목만 바꾸면 이력을 남기지 않고 상태를 바꾼 시각도 그대로 둔다', () => {
    // When
    const result = applyIssueUpdate(openIssue(), { title: '별점 입력 화면' }, NOW);

    // Then
    expect(result).toEqual({
      kind: 'changed',
      issue: { ...openIssue(), title: '별점 입력 화면' },
      event: null,
    });
  });

  test('마감을 지우는 요청을 받기 위해 마감 null은 마감 없음으로 바꾼다', () => {
    // When
    const result = applyIssueUpdate(openIssue(), { due: null }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { due: null } });
  });

  test('화면이 칸을 한꺼번에 보낼 수 있도록 제목과 상태를 함께 바꾸면 두 칸을 함께 바꾼다', () => {
    // When
    const result = applyIssueUpdate(
      openIssue('TODO'),
      { title: '별점 입력 화면', status: 'IN_PROGRESS' },
      NOW,
    );

    // Then
    expect(result).toMatchObject({
      kind: 'changed',
      issue: { title: '별점 입력 화면', status: 'IN_PROGRESS' },
    });
  });

  test('빈 수정이 아무것도 적지 않도록 지금과 같은 값만 보내면 바뀐 것이 없다고 답한다', () => {
    // Given
    const issue = openIssue('TODO');

    // When
    const result = applyIssueUpdate(
      issue,
      { title: issue.title, due: issue.due, status: 'TODO' },
      NOW,
    );

    // Then
    expect(result).toEqual({ kind: 'unchanged' });
  });

  test('마감이 없는 이슈에 마감 null을 보내면 바뀐 것이 없다고 답한다', () => {
    // Given
    const issue = { ...openIssue(), due: null };

    // When
    const result = applyIssueUpdate(issue, { due: null }, NOW);

    // Then
    expect(result).toEqual({ kind: 'unchanged' });
  });
});

describe('닫힌 이슈 수정', () => {
  test('끝난 일의 기록을 지키기 위해 닫힌 이슈에 다른 제목을 보내면 거부한다', () => {
    // When
    const attempt = () => applyIssueUpdate(closedIssue(), { title: '별점 입력 화면' }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_CLOSED' }));
  });

  test('끝난 일의 기록을 지키기 위해 닫힌 이슈에 다른 마감을 보내면 거부한다', () => {
    // When
    const attempt = () => applyIssueUpdate(closedIssue(), { due: null }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_CLOSED' }));
  });

  test('화면이 모든 칸을 함께 보내도 되도록 닫힌 이슈에 지금과 같은 제목을 보내면 거부하지 않는다', () => {
    // Given
    const issue = closedIssue();

    // When
    const result = applyIssueUpdate(issue, { title: issue.title, status: 'DONE' }, NOW);

    // Then
    expect(result).toEqual({ kind: 'unchanged' });
  });

  test('다시 열기와 내용 수정을 한 번에 하지 못하도록 TODO와 다른 제목을 함께 보내면 거부한다', () => {
    // When
    const attempt = () =>
      applyIssueUpdate(closedIssue(), { title: '별점 입력 화면', status: 'TODO' }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_CLOSED' }));
  });

  test('닫힌 이슈라는 안내가 먼저 나오도록 못 가는 상태와 다른 제목을 함께 보내면 닫힘으로 거부한다', () => {
    // When
    const attempt = () =>
      applyIssueUpdate(closedIssue(), { title: '별점 입력 화면', status: 'IN_PROGRESS' }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_CLOSED' }));
  });
});

describe('마일스톤에 든 이슈의 상태', () => {
  test('상태를 바꿔도 이슈가 마일스톤에서 빠지지 않도록 닫으면 마일스톤을 그대로 둔다', () => {
    // Given: 마일스톤 2에 든 열린 이슈
    const issue = { ...openIssue('IN_PROGRESS'), milestoneId: 2 };

    // When
    const result = applyIssueUpdate(issue, { status: 'DONE' }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { status: 'DONE', milestoneId: 2 } });
  });
});

describe('이슈의 마일스톤 바꾸기', () => {
  test('이력에는 상태 변경만 남도록 열린 이슈의 마일스톤을 바꾸면 이력은 남기지 않는다', () => {
    // When
    const result = applyIssueUpdate(openIssue(), { milestoneId: 2 }, NOW);

    // Then
    expect(result).toEqual({
      kind: 'changed',
      issue: { ...openIssue(), milestoneId: 2 },
      event: null,
    });
  });

  test('미지정으로 돌릴 수 있도록 마일스톤 null은 마일스톤에서 빼는 것으로 바꾼다', () => {
    // Given
    const issue = { ...openIssue(), milestoneId: 2 };

    // When
    const result = applyIssueUpdate(issue, { milestoneId: null }, NOW);

    // Then
    expect(result).toMatchObject({ kind: 'changed', issue: { milestoneId: null } });
  });

  test('끝난 일이 다른 묶음으로 옮겨지지 않도록 닫힌 이슈에 다른 마일스톤을 보내면 거부한다', () => {
    // When
    const attempt = () => applyIssueUpdate(closedIssue(), { milestoneId: 2 }, NOW);

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'ISSUE_CLOSED' }));
  });

  test('화면이 모든 칸을 함께 보내도 되도록 닫힌 이슈에 지금과 같은 마일스톤을 보내면 바뀐 것이 없다고 답한다', () => {
    // Given
    const issue = { ...closedIssue(), milestoneId: 2 };

    // When
    const result = applyIssueUpdate(issue, { milestoneId: 2 }, NOW);

    // Then
    expect(result).toEqual({ kind: 'unchanged' });
  });
});

describe('이슈가 마일스톤에 들어가도 되는지', () => {
  test('열린 마일스톤에는 같은 프로젝트의 이슈를 넣을 수 있다', () => {
    // Given
    const issue = { ...openIssue(), milestoneId: 2 };

    // When
    const attempt = () =>
      assertIssueFitsMilestone({ issue, guard: { projectId: 1, isClosed: false } });

    // Then
    expect(attempt).not.toThrow();
  });

  test('지운 마일스톤에 이슈가 들어가지 않도록 마일스톤을 찾지 못했으면 거부한다', () => {
    // Given
    const issue = { ...openIssue(), milestoneId: 2 };

    // When
    const attempt = () => assertIssueFitsMilestone({ issue, guard: null });

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'MILESTONE_NOT_FOUND' }));
  });

  test('프로젝트 경계가 섞이지 않도록 다른 프로젝트의 마일스톤이면 거부한다', () => {
    // Given
    const issue = { ...openIssue(), milestoneId: 2 };

    // When
    const attempt = () =>
      assertIssueFitsMilestone({ issue, guard: { projectId: 9, isClosed: false } });

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'MILESTONE_PROJECT_MISMATCH' }));
  });

  test('거부 이유가 하나로 정해지도록 다른 프로젝트의 닫힌 마일스톤이면 프로젝트가 다르다는 것으로 거부한다', () => {
    // Given
    const issue = { ...openIssue(), milestoneId: 2 };

    // When
    const attempt = () =>
      assertIssueFitsMilestone({ issue, guard: { projectId: 9, isClosed: true } });

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'MILESTONE_PROJECT_MISMATCH' }));
  });

  test('닫힌 마일스톤에 할 일이 생기지 않도록 열린 이슈를 닫힌 마일스톤에 두면 거부한다', () => {
    // Given: 새로 만들거나, 다시 열거나, 닫은 것을 되돌린 열린 이슈
    const issue = { ...openIssue('TODO'), milestoneId: 2 };

    // When
    const attempt = () =>
      assertIssueFitsMilestone({ issue, guard: { projectId: 1, isClosed: true } });

    // Then
    expect(attempt).toThrow(expect.objectContaining({ code: 'MILESTONE_CLOSED' }));
  });

  test('닫힌 마일스톤의 끝난 이슈는 그대로 둘 수 있도록 닫힌 이슈는 닫힌 마일스톤에 있어도 허용한다', () => {
    // Given
    const issue = { ...closedIssue(), milestoneId: 2 };

    // When
    const attempt = () =>
      assertIssueFitsMilestone({ issue, guard: { projectId: 1, isClosed: true } });

    // Then
    expect(attempt).not.toThrow();
  });
});

describe('보드 이동', () => {
  test.each([
    ['TODO', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'TODO'],
    ['IN_PROGRESS', 'IN_REVIEW'],
    ['IN_REVIEW', 'IN_PROGRESS'],
    ['IN_REVIEW', 'DONE'],
  ] as const)(
    '드래그는 흐름을 따르므로 %s에서 이웃한 %s로는 옮기고 상태 이력을 남긴다',
    (from, to) => {
      // When
      const result = applyIssueMove(openIssue(from), { status: to, milestoneId: null }, NOW);

      // Then
      expect(result.issue).toMatchObject({ status: to, statusChangedAt: NOW });
      expect(result.event).toEqual({ at: NOW, from, to });
    },
  );

  test.each([
    ['TODO', 'IN_REVIEW'],
    ['TODO', 'DONE'],
    ['IN_PROGRESS', 'DONE'],
  ] as const)(
    '드래그로 단계를 건너뛰지 않도록 %s에서 이웃하지 않은 %s로 옮기면 ISSUE_TRANSITION_NOT_ALLOWED를 던진다',
    (from, to) => {
      expect(() => applyIssueMove(openIssue(from), { status: to, milestoneId: null }, NOW)).toThrow(
        expect.objectContaining({ code: 'ISSUE_TRANSITION_NOT_ALLOWED' }),
      );
    },
  );

  test('닫힌 이슈를 다시 열 수 있도록 DONE에서 TODO로 옮기면 닫은 시각을 비운다', () => {
    // When
    const result = applyIssueMove(closedIssue(), { status: 'TODO', milestoneId: null }, NOW);

    // Then
    expect(result.issue).toMatchObject({ status: 'TODO', closedAt: null });
    expect(result.event).toEqual({ at: NOW, from: 'DONE', to: 'TODO' });
  });

  test('닫힌 이슈는 TODO로만 다시 열도록 DONE에서 IN_PROGRESS로 옮기면 ISSUE_TRANSITION_NOT_ALLOWED를 던진다', () => {
    expect(() =>
      applyIssueMove(closedIssue(), { status: 'IN_PROGRESS', milestoneId: null }, NOW),
    ).toThrow(expect.objectContaining({ code: 'ISSUE_TRANSITION_NOT_ALLOWED' }));
  });

  test('끝난 일이 다른 묶음으로 옮겨지지 않도록 닫힌 이슈의 마일스톤을 바꾸면 상태 판단보다 먼저 ISSUE_CLOSED를 던진다', () => {
    // Given
    const issue = { ...closedIssue(), milestoneId: 1 };

    // When, Then: 이웃하지 않은 상태와 함께 보내도 닫힌 이슈 오류가 먼저 남
    expect(() => applyIssueMove(issue, { status: 'IN_REVIEW', milestoneId: 2 }, NOW)).toThrow(
      expect.objectContaining({ code: 'ISSUE_CLOSED' }),
    );
  });

  test('레인만 바꾸면 체류 시간이 이어지도록 상태가 같으면 이력을 남기지 않고 상태 시각도 그대로 둔다', () => {
    // When
    const result = applyIssueMove(
      openIssue('IN_PROGRESS'),
      { status: 'IN_PROGRESS', milestoneId: 2 },
      NOW,
    );

    // Then
    expect(result.issue).toMatchObject({ milestoneId: 2, statusChangedAt: CREATED_AT });
    expect(result.event).toBeNull();
  });
});
