import type { MilestoneFormValues } from './milestone.types';

// 새 마일스톤 폼의 처음 값
export const DEFAULT_MILESTONE_FORM_VALUES: MilestoneFormValues = {
  title: '',
  startDate: null,
  due: null,
  background: '',
  solution: '',
  expectedEffect: '',
  memo: '',
};
