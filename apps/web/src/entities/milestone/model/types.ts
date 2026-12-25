import type { Milestone as MilestoneResponse } from '@lokibench/shared/contracts';

// 마일스톤을 가리키는 키 (마일스톤은 m{id}, 미지정은 none, 보드 레인과 마일스톤 메뉴가 함께 씀)
export type MilestoneKey = `m${number}` | 'none';

// 화면이 쓰는 마일스톤 (서버 응답의 시각을 Date로 바꾼 것, 시작일과 마감은 날짜라 문자열 그대로)
export interface Milestone extends Omit<MilestoneResponse, 'createdAt' | 'closedAt'> {
  createdAt: Date;
  closedAt: Date | null;
}
