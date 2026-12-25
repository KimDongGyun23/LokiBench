import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

import { parseStoredInstant } from '@/database/utils/parse-stored-instant';

import type { Milestone } from './milestone.model';

/**
 * milestones 테이블의 한 행을 TypeORM에 알려 주는 엔티티다.
 */
@Entity('milestones')
export class MilestoneEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'project_id', type: 'integer' })
  projectId!: number;

  @Column({ type: 'text' })
  title!: string;

  // 시각 없이 YYYY-MM-DD 날짜만 저장함
  @Column({ name: 'start_date', type: 'text', nullable: true })
  startDate!: string | null;

  // 시각 없이 YYYY-MM-DD 날짜만 저장함
  @Column({ type: 'text', nullable: true })
  due!: string | null;

  // 네 칸은 비어 있으면 null이 아니라 빈 글
  @Column({ type: 'text', default: '' })
  background!: string;

  @Column({ type: 'text', default: '' })
  solution!: string;

  @Column({ name: 'expected_effect', type: 'text', default: '' })
  expectedEffect!: string;

  @Column({ type: 'text', default: '' })
  memo!: string;

  @Column({ name: 'created_at', type: 'text' })
  createdAt!: string;

  @Column({ name: 'closed_at', type: 'text', nullable: true })
  closedAt!: string | null;
}

/**
 * 엔티티를 도메인 마일스톤으로 바꾼다.
 *
 * - DB에 ISO 문자열로 저장한 시각을 Date로 바꾼다
 *
 * @param entity DB에서 읽은 엔티티
 * @returns service가 다루는 도메인 마일스톤
 */
export function toMilestoneModel(entity: MilestoneEntity): Milestone {
  const { id, closedAt } = entity;

  return {
    id,
    projectId: entity.projectId,
    title: entity.title,
    startDate: entity.startDate,
    due: entity.due,
    background: entity.background,
    solution: entity.solution,
    expectedEffect: entity.expectedEffect,
    memo: entity.memo,
    createdAt: parseStoredInstant({ value: entity.createdAt, column: 'milestones.created_at', id }),
    closedAt:
      closedAt === null
        ? null
        : parseStoredInstant({ value: closedAt, column: 'milestones.closed_at', id }),
  };
}
