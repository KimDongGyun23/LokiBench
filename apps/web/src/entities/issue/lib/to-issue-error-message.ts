import type { ErrorCode } from '@lokibench/shared/contracts';

import { ISSUE_ERROR_MESSAGES } from '@/entities/issue/model/constant';
import { ApiError } from '@/shared/api/api-client';

// 문구를 고를 오류와 맞는 문구가 없을 때 쓸 문구
interface ToIssueErrorMessageParams {
  error: unknown;
  fallback: string;
}

/**
 * 이슈 요청이 실패했을 때 알릴 문구를 고른다.
 *
 * - 서버 거부 코드에 맞는 문구가 있으면 그 문구, 없으면 넘긴 문구를 쓴다
 *
 * @param params.error 요청이 던진 오류
 * @param params.fallback 맞는 문구가 없을 때 쓸 문구 (무엇을 못 했는지)
 * @returns 알릴 문구
 */
export function toIssueErrorMessage({ error, fallback }: ToIssueErrorMessageParams): string {
  if (!(error instanceof ApiError)) return fallback;

  // 서버 코드에는 이슈와 상관없는 것(VALIDATION, INTERNAL 등)도 있어서 표에 없을 수 있는 키로 보고 찾음
  const messages: Partial<Record<ErrorCode, string>> = ISSUE_ERROR_MESSAGES;
  return messages[error.code] ?? fallback;
}
