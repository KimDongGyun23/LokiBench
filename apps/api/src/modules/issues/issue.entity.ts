import { CLOSED_ISSUE_STATUS, ISSUE_STATUSES, type IssueStatus } from '@lokibench/shared/domain';
import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import { z } from 'zod';

import { parseStoredInstant } from '@/database/utils/parse-stored-instant';
import { tryParseJson } from '@/database/utils/try-parse-json';

import type { Issue, IssueEvent, NewIssue, NewStatusEvent, OpenIssueCount } from './issue.model';

/**
 * issues 테이블의 한 행을 TypeORM에 알려 주는 엔티티다.
 */
@Entity('issues')
export class IssueEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'project_id', type: 'integer' })
  projectId!: number;

  // 프로젝트와 무관하게 1부터 이어지는 번호
  @Column({ type: 'integer', unique: true })
  number!: number;

  @Column({ type: 'text' })
  title!: string;

  // 시각 없이 YYYY-MM-DD 날짜만 저장함
  @Column({ type: 'text', nullable: true })
  due!: string | null;

  // null이면 미지정
  @Column({ name: 'milestone_id', type: 'integer', nullable: true })
  milestoneId!: number | null;

  @Column({ type: 'text' })
  status!: IssueStatus;

  @Column({ name: 'status_changed_at', type: 'text' })
  statusChangedAt!: string;

  @Column({ name: 'created_at', type: 'text' })
  createdAt!: string;

  @Column({ name: 'closed_at', type: 'text', nullable: true })
  closedAt!: string | null;
}

/**
 * issue_events 테이블의 한 행을 TypeORM에 알려 주는 엔티티다.
 */
@Entity('issue_events')
export class IssueEventEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'issue_id', type: 'integer' })
  issueId!: number;

  @Column({ type: 'text' })
  at!: string;

  @Column({ type: 'text' })
  kind!: IssueEvent['kind'];

  // 상태 변경 기록만 이전 상태와 새 상태를 JSON 글자로 가짐
  @Column({ type: 'text', nullable: true })
  payload!: string | null;
}

/**
 * issue_counter 테이블의 하나뿐인 행을 TypeORM에 알려 주는 엔티티다.
 */
@Entity('issue_counter')
export class IssueCounterEntity {
  @PrimaryColumn({ type: 'integer' })
  id!: number;

  // 마지막으로 내준 이슈 번호
  @Column({ type: 'integer' })
  value!: number;
}

// 상태 변경 이력의 payload 모양 (이전 상태와 새 상태)
const statusPayloadSchema = z.object({
  from: z.enum(ISSUE_STATUSES),
  to: z.enum(ISSUE_STATUSES),
});

/**
 * 엔티티를 도메인 이슈로 바꾼다.
 *
 * - DB에 ISO 문자열로 저장한 시각을 Date로 바꾼다
 * - 닫힌 상태와 닫은 시각이 어긋난 행은 도메인 타입으로 만들 수 없어 오류로 던진다
 *
 * @param entity DB에서 읽은 엔티티
 * @returns service가 다루는 도메인 이슈
 */
export function toIssueModel(entity: IssueEntity): Issue {
  const { id, status, closedAt } = entity;
  const base = {
    id,
    projectId: entity.projectId,
    number: entity.number,
    title: entity.title,
    due: entity.due,
    milestoneId: entity.milestoneId,
    statusChangedAt: parseStoredInstant({
      value: entity.statusChangedAt,
      column: 'issues.status_changed_at',
      id,
    }),
    createdAt: parseStoredInstant({ value: entity.createdAt, column: 'issues.created_at', id }),
  };

  const isClosedStatus = status === CLOSED_ISSUE_STATUS;
  const hasClosedAt = closedAt !== null;

  // 닫힌 상태이고 닫은 시각이 있으면 닫힌 이슈
  if (isClosedStatus && hasClosedAt) {
    return {
      ...base,
      status,
      closedAt: parseStoredInstant({ value: closedAt, column: 'issues.closed_at', id }),
    };
  }

  // 닫히지 않은 상태이고 닫은 시각이 없으면 열린 이슈
  if (!isClosedStatus && !hasClosedAt) {
    return { ...base, status, closedAt };
  }

  throw new Error(`issues.status와 closed_at이 어긋남: id=${id}`);
}

/**
 * 엔티티를 도메인 이슈 이력으로 바꾼다.
 *
 * - 상태 변경 이력은 payload의 JSON에서 이전 상태와 새 상태를 꺼낸다
 * - DB는 JSON 모양을 검사하지 않으므로 여기서 검사하고, 깨진 행은 오류로 던진다
 *
 * @param entity DB에서 읽은 엔티티
 * @returns service가 다루는 도메인 이슈 이력
 */
export function toIssueEventModel(entity: IssueEventEntity): IssueEvent {
  const base = {
    id: entity.id,
    issueId: entity.issueId,
    at: parseStoredInstant({ value: entity.at, column: 'issue_events.at', id: entity.id }),
  };

  // 만든 이력은 payload가 없음
  if (entity.kind === 'CREATED') return { ...base, kind: entity.kind };

  // 이전 상태와 새 상태를 꺼낼 수 없으면 어느 행인지 알림
  const payload = statusPayloadSchema.safeParse(tryParseJson(entity.payload));
  if (!payload.success) {
    throw new Error(`issue_events.payload 형식이 잘못됨: id=${entity.id}`);
  }

  return { ...base, kind: entity.kind, from: payload.data.from, to: payload.data.to };
}

// 프로젝트별로 세어 읽은 행의 모양 (엔티티가 아니라 TypeORM이 모양을 보장하지 않음)
const openIssueCountRowSchema = z.object({
  projectId: z.number().int().positive(),
  count: z.number().int().positive(),
});

/**
 * 프로젝트별로 세어 읽은 행을 도메인 열린 이슈 수로 바꾼다.
 *
 * - 집계 결과는 엔티티가 아니라 타입 검사 없이 오므로 여기서 모양을 검사하고, 어긋난 행은 오류로 던진다
 *
 * @param row DB에서 세어 읽은 행
 * @returns service가 다루는 프로젝트 하나의 열린 이슈 수
 */
export function toOpenIssueCountModel(row: unknown): OpenIssueCount {
  const parsed = openIssueCountRowSchema.safeParse(row);

  // 어느 행이 어긋났는지 알림
  if (!parsed.success) {
    throw new Error(`열린 이슈 수 행 형식이 잘못됨: ${JSON.stringify(row)}`);
  }

  return parsed.data;
}

/**
 * 도메인 이슈를 UPDATE에 넣을 엔티티 칸으로 바꾼다.
 *
 * - 만든 뒤 바뀌지 않는 칸(id, 프로젝트, 번호, 만든 시각)은 넣지 않는다
 *
 * @param issue 저장할 도메인 이슈
 * @returns 바꿀 칸과 그 값
 */
export function toIssueEntityUpdate(
  issue: Issue,
): Pick<IssueEntity, 'title' | 'due' | 'milestoneId' | 'status' | 'statusChangedAt' | 'closedAt'> {
  return {
    title: issue.title,
    due: issue.due,
    milestoneId: issue.milestoneId,
    status: issue.status,
    statusChangedAt: issue.statusChangedAt.toISOString(),
    closedAt: issue.closedAt?.toISOString() ?? null,
  };
}

/**
 * 저장 전의 새 이슈를 INSERT에 넣을 엔티티 칸으로 바꾼다.
 *
 * @param issue 저장 전의 새 이슈
 * @returns 넣을 칸과 그 값
 */
export function toNewIssueEntity(issue: NewIssue): Omit<IssueEntity, 'id'> {
  return {
    projectId: issue.projectId,
    number: issue.number,
    title: issue.title,
    due: issue.due,
    milestoneId: issue.milestoneId,
    status: issue.status,
    statusChangedAt: issue.statusChangedAt.toISOString(),
    createdAt: issue.createdAt.toISOString(),
    closedAt: null,
  };
}

/**
 * 새 이슈의 만든 이력을 INSERT에 넣을 엔티티 칸으로 바꾼다.
 *
 * @param params.issueId 만든 이슈 id
 * @param params.at 만든 시각
 * @returns 넣을 칸과 그 값
 */
export function toCreatedEventEntity({
  issueId,
  at,
}: {
  issueId: number;
  at: Date;
}): Omit<IssueEventEntity, 'id'> {
  return { issueId, at: at.toISOString(), kind: 'CREATED', payload: null };
}

/**
 * 저장 전의 상태 변경 이력을 INSERT에 넣을 엔티티 칸으로 바꾼다.
 *
 * - 이전 상태와 새 상태는 payload에 JSON 글자로 담는다
 *
 * @param params.issueId 이력을 남길 이슈 id
 * @param params.event 저장 전의 상태 변경 이력
 * @returns 넣을 칸과 그 값
 */
export function toStatusEventEntity({
  issueId,
  event,
}: {
  issueId: number;
  event: NewStatusEvent;
}): Omit<IssueEventEntity, 'id'> {
  return {
    issueId,
    at: event.at.toISOString(),
    kind: 'STATUS',
    payload: JSON.stringify({ from: event.from, to: event.to }),
  };
}
