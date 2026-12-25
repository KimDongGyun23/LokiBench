import { ApiError } from '@/shared/api/api-client';

import { toIssueErrorMessage } from './to-issue-error-message';

const FALLBACK = '이슈를 저장하지 못했습니다. 다시 시도해 주세요.';

describe('이슈 거부 문구', () => {
  test('무엇이 막았는지 알도록 거부 코드에 맞는 문구가 있으면 그 문구를 쓴다', () => {
    // Given
    const error = new ApiError('ISSUE_CLOSED', 409);

    // When, Then
    expect(toIssueErrorMessage({ error, fallback: FALLBACK })).toBe(
      '닫힌 이슈는 상태만 바꿀 수 있습니다.',
    );
  });

  test('맞는 문구가 없거나 서버 거부가 아니면 다시 시도하라는 문구를 쓴다', () => {
    // When, Then
    expect(toIssueErrorMessage({ error: new ApiError('INTERNAL', 500), fallback: FALLBACK })).toBe(
      FALLBACK,
    );
    expect(toIssueErrorMessage({ error: new Error('network'), fallback: FALLBACK })).toBe(FALLBACK);
  });
});
