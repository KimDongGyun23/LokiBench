import { dateOnlySchema, issueStatusSchema } from '@lokibench/shared/contracts';
import { ISSUE_TITLE_MAX_LENGTH } from '@lokibench/shared/values';
import { z } from 'zod';

// 제목이 비었을 때 제목 칸 아래에 보일 문구
const EMPTY_TITLE_MESSAGE = '제목을 입력해 주세요.';

// 제목 칸 검사 (서버와 같은 규칙에 빈 제목 문구만 붙임)
const formTitleSchema = z.string().trim().min(1, EMPTY_TITLE_MESSAGE).max(ISSUE_TITLE_MAX_LENGTH);

// 새 이슈 폼의 검사
export const newIssueFormSchema = z.object({
  projectId: z.number(),
  milestoneId: z.number().nullable(),
  title: formTitleSchema,
  due: dateOnlySchema.nullable(),
});
export type NewIssueFormValues = z.infer<typeof newIssueFormSchema>;

// 수정 폼의 검사
export const editIssueFormSchema = z.object({
  title: formTitleSchema,
  due: dateOnlySchema.nullable(),
  status: issueStatusSchema,
  milestoneId: z.number().nullable(),
});
export type EditIssueFormValues = z.infer<typeof editIssueFormSchema>;
