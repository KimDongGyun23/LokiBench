import { z } from 'zod';

import { ISSUE_STATUSES, ISSUE_TITLE_MAX_LENGTH } from '../domain';
import { dateOnlySchema } from './date';

// 이슈 상태 규칙
export const issueStatusSchema = z.enum(ISSUE_STATUSES);

// 이슈 제목 입력 규칙 (앞뒤 공백을 지운 뒤 길이를 봄)
export const issueTitleSchema = z.string().trim().min(1).max(ISSUE_TITLE_MAX_LENGTH);

// 이슈가 든 마일스톤 id (null이면 미지정)
const issueMilestoneIdSchema = z.number().int().positive().nullable();

// 이슈 응답 (이미 저장된 값이라 제목에 입력 규칙을 다시 걸지 않음)
export const issueSchema = z.object({
  id: z.number().int().positive(),
  projectId: z.number().int().positive(),
  number: z.number().int().positive(),
  title: z.string(),
  due: dateOnlySchema.nullable(),
  milestoneId: issueMilestoneIdSchema,
  status: issueStatusSchema,
  statusChangedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  closedAt: z.iso.datetime().nullable(),
});
export type Issue = z.infer<typeof issueSchema>;

// 이슈 추가 요청 (상태와 번호는 서버가 정하므로 들어와도 버림)
export const createIssueRequestSchema = z.object({
  projectId: z.number().int().positive(),
  title: issueTitleSchema,
  due: dateOnlySchema.nullable().optional(),
  milestoneId: issueMilestoneIdSchema.optional(),
});
export type CreateIssueRequest = z.infer<typeof createIssueRequestSchema>;

// 이슈 수정 요청 (바꿀 칸만 담고, 마감과 마일스톤은 키가 없으면 그대로 두고 null이면 지우거나 뺌)
export const updateIssueRequestSchema = z
  .object({
    title: issueTitleSchema.optional(),
    due: dateOnlySchema.nullable().optional(),
    status: issueStatusSchema.optional(),
    milestoneId: issueMilestoneIdSchema.optional(),
  })
  .refine(
    (body) =>
      body.title !== undefined ||
      body.due !== undefined ||
      body.status !== undefined ||
      body.milestoneId !== undefined,
    { message: '제목, 마감, 상태, 마일스톤 중 하나는 있어야 합니다.' },
  );
export type UpdateIssueRequest = z.infer<typeof updateIssueRequestSchema>;

// 이슈 목록 조회 쿼리 (쿼리는 글자로 오므로 숫자 글자만 받아 숫자로 바꿈, 프로젝트가 없으면 모든 프로젝트)
export const listIssuesQuerySchema = z.object({
  projectId: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().positive())
    .optional(),
});
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;

// 프로젝트 하나의 열린 이슈 수 응답 (열린 상태는 TODO, IN_PROGRESS, IN_REVIEW)
export const openIssueCountSchema = z.object({
  projectId: z.number().int().positive(),
  count: z.number().int().nonnegative(),
});
export type OpenIssueCount = z.infer<typeof openIssueCountSchema>;

// 한 주의 생성 수와 닫음 수 (weekStart는 그 주 월요일)
const issueTrendWeekSchema = z.object({
  weekStart: dateOnlySchema,
  createdCount: z.number().int().nonnegative(),
  closedCount: z.number().int().nonnegative(),
});

// 최근 12주 이슈 추이 (주는 오래된 것부터, 대상이 없는 평균과 비율은 null)
export const issueTrendsSchema = z.object({
  weeks: z.array(issueTrendWeekSchema).length(12),
  averageLeadDays: z.number().nonnegative().nullable(),
  dueComplianceRate: z.number().min(0).max(1).nullable(),
  averageDwellDays: z.object({
    TODO: z.number().nonnegative(),
    IN_PROGRESS: z.number().nonnegative(),
    IN_REVIEW: z.number().nonnegative(),
  }),
});
export type IssueTrends = z.infer<typeof issueTrendsSchema>;

// 하루 변화 조회의 쿼리
export const dailyIssueChangesQuerySchema = z.object({ date: dateOnlySchema });
export type DailyIssueChangesQuery = z.infer<typeof dailyIssueChangesQuerySchema>;

// 그날 상태가 바뀐 이슈 한 줄 (statuses는 그날 거쳐 온 상태, 첫 칸이 첫 상태, 끝 칸이 끝 상태)
const dailyStatusChangeSchema = z.object({
  issueId: z.number().int().positive(),
  statuses: z.array(issueStatusSchema).min(2),
});

// 하루 동안 이슈에 일어난 일 (목록마다 화면에 그릴 순서)
export const dailyIssueChangesSchema = z.object({
  closed: z.array(dailyStatusChangeSchema.extend({ leadDays: z.number().int().positive() })),
  progressed: z.array(dailyStatusChangeSchema),
  created: z.array(z.object({ issueId: z.number().int().positive(), status: issueStatusSchema })),
});
export type DailyIssueChanges = z.infer<typeof dailyIssueChangesSchema>;
