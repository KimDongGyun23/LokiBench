import type { IssueStatus } from '@lokibench/shared/values';

// 새 이슈 폼이 편집하는 칸
export interface NewIssueFormValues {
  projectId: number;
  milestoneId: number | null;
  title: string;
  due: string | null;
}

// 수정 폼이 편집하는 칸
export interface EditIssueFormValues {
  title: string;
  due: string | null;
  status: IssueStatus;
  milestoneId: number | null;
}
