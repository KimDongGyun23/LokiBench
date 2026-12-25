import type { DailyMemo as DailyMemoResponse } from '@lokibench/shared/contracts';

import type { DailyMemo } from './daily-memo.model';

export function toDailyMemoResponse(memo: DailyMemo): DailyMemoResponse {
  return { date: memo.date, text: memo.text };
}
