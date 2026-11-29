import type { UpdateMilestoneRequest } from '@lokibench/shared/contracts';

// 마일스톤 목록의 필터
export type MilestoneFilter = 'all' | 'open' | 'closed';

// 화면이 편집하는 칸 (서버 요청과 같은 모양, 프로젝트는 폼 밖에서 고름)
export type MilestoneFormValues = UpdateMilestoneRequest;
