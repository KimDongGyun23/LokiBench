import type { DdayTone } from '@/shared/lib/date';

// 마감 D-n 표기의 색 (오늘 마감과 지난 마감은 굵게)
export const DDAY_TONE_CLASS: Record<DdayTone, string> = {
  normal: 'text-muted-fg',
  today: 'text-peach font-semibold',
  overdue: 'text-coral font-semibold',
};
