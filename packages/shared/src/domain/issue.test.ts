import { compareIssueStatus, isIssueClosed } from './issue';

describe('이슈 판단', () => {
  test('닫힘은 DONE 하나라서 DONE만 닫힌 이슈로 본다', () => {
    // When, Then
    expect(isIssueClosed({ status: 'DONE' })).toBe(true);
    expect(isIssueClosed({ status: 'TODO' })).toBe(false);
    expect(isIssueClosed({ status: 'IN_PROGRESS' })).toBe(false);
    expect(isIssueClosed({ status: 'IN_REVIEW' })).toBe(false);
  });

  test('보드의 열과 같은 순서로 놓도록 상태를 할 일, 진행, 검토, 완료 순으로 비교한다', () => {
    // When
    const sorted = (['DONE', 'TODO', 'IN_REVIEW', 'IN_PROGRESS'] as const)
      .slice()
      .sort(compareIssueStatus);

    // Then
    expect(sorted).toEqual(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
  });
});
