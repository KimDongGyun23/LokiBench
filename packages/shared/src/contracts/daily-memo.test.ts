import { dailyMemoParamsSchema, dailyMemoSchema, saveDailyMemoRequestSchema } from './daily-memo';

describe('그날 메모', () => {
  test('메모를 지울 수 있도록 빈 글도 받는다', () => {
    expect(saveDailyMemoRequestSchema.parse({ text: '' })).toEqual({ text: '' });
  });

  test('한 화면에서 읽을 분량으로 묶기 위해 2,000자를 넘으면 거부한다', () => {
    expect(saveDailyMemoRequestSchema.safeParse({ text: '가'.repeat(2000) }).success).toBe(true);
    expect(saveDailyMemoRequestSchema.safeParse({ text: '가'.repeat(2001) }).success).toBe(false);
  });

  test('날짜가 메모의 키이므로 YYYY-MM-DD가 아닌 날짜는 거부한다', () => {
    expect(dailyMemoParamsSchema.safeParse({ date: '2026-2-3' }).success).toBe(false);
    expect(dailyMemoParamsSchema.parse({ date: '2026-10-25' })).toEqual({ date: '2026-10-25' });
  });

  test('날짜와 글을 함께 돌려준다', () => {
    const memo = { date: '2026-10-25', text: '상세 개편은 메모만 남음' };

    expect(dailyMemoSchema.parse(memo)).toEqual(memo);
  });
});
