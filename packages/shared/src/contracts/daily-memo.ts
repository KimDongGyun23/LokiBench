import { z } from 'zod';

import { DAILY_MEMO_MAX_LENGTH } from '../domain';
import { dateOnlySchema } from './date';

// 그날 메모 (날짜마다 하나)
export const dailyMemoSchema = z.object({
  date: dateOnlySchema,
  text: z.string().max(DAILY_MEMO_MAX_LENGTH),
});
export type DailyMemo = z.infer<typeof dailyMemoSchema>;

// 메모 경로의 날짜
export const dailyMemoParamsSchema = dailyMemoSchema.pick({ date: true });

// 메모 저장 요청
export const saveDailyMemoRequestSchema = dailyMemoSchema.pick({ text: true });
export type SaveDailyMemoRequest = z.infer<typeof saveDailyMemoRequestSchema>;
