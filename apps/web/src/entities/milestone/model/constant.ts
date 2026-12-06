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

// 마일스톤 메뉴에서 "미지정"의 값 (드롭다운 값은 빈 글자를 쓸 수 없음)
export const NO_MILESTONE_VALUE = 'none';
