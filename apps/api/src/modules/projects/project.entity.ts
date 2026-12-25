import type { ProjectColor } from '@lokibench/shared/domain';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

import { parseStoredInstant } from '@/database/utils/parse-stored-instant';

import type { Project } from './project.model';

/**
 * projects 테이블의 한 행을 TypeORM에 알려 주는 엔티티다.
 */
@Entity('projects')
export class ProjectEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'text', unique: true })
  name!: string;

  @Column({ type: 'text' })
  color!: ProjectColor;

  // ISO 8601 UTC 문자열로 저장해 sqlite를 직접 열어도 읽히게 함
  @Column({ name: 'created_at', type: 'text' })
  createdAt!: string;
}

/**
 * 엔티티를 도메인 프로젝트로 바꾼다.
 *
 * - DB에 ISO 문자열로 저장한 시각을 Date로 바꾼다
 *
 * @param entity DB에서 읽은 엔티티
 * @returns service가 다루는 도메인 프로젝트
 */
export function toProjectModel(entity: ProjectEntity): Project {
  return {
    id: entity.id,
    name: entity.name,
    color: entity.color,
    createdAt: parseStoredInstant({
      value: entity.createdAt,
      column: 'projects.created_at',
      id: entity.id,
    }),
  };
}
