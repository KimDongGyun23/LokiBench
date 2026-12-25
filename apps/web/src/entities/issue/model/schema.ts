import { dateOnlySchema, issueSchema, issueStatusSchema } from '@lokibench/shared/contracts';
import { ISSUE_TITLE_MAX_LENGTH } from '@lokibench/shared/domain';
import { z } from 'zod';

// 화면이 쓰는 이슈 (서버 응답의 시각을 Date로 바꾼 것, 마감은 날짜라 문자열 그대로)
// 끌기 data처럼 타입 없이 건너온 이슈를 읽을 때도 씀
export const issueModelSchema = issueSchema.extend({
  statusChangedAt: z.date(),
  createdAt: z.date(),
  closedAt: z.date().nullable(),
});
export type Issue = z.infer<typeof issueModelSchema>;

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
