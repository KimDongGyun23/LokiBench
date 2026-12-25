import type { UpdateMilestoneRequest } from '@lokibench/shared/contracts';

// 새 마일스톤 폼의 처음 값
export const DEFAULT_MILESTONE_FORM_VALUES: UpdateMilestoneRequest = {
  title: '',
  startDate: null,
  due: null,
  background: '',
  solution: '',
  expectedEffect: '',
  memo: '',
};

// 마일스톤이 없는 이슈를 묶는 자리의 이름
export const NO_MILESTONE_LABEL = '미지정';
