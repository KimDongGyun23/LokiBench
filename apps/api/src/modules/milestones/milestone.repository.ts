import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';

import { isUniqueViolation } from '@/database/utils/is-unique-violation';
import { runExclusive } from '@/database/utils/run-exclusive';
import { DomainError } from '@/errors/domain-error';
import { readMilestoneIssueSummary } from '@/modules/issues/issue.reader';

import { MilestoneEntity, toMilestoneModel } from './milestone.entity';
import type {
  CloseMilestoneInput,
  CreateMilestoneInput,
  Milestone,
  UpdateMilestoneInput,
} from './milestone.model';
import {
  assertCanCloseMilestone,
  assertCanDeleteMilestone,
  sortMilestones,
} from './milestone.rules';

// 마일스톤 행을 저장할 때 넘기는 값
interface SaveMilestoneParams {
  manager: EntityManager;
  entity: MilestoneEntity;
}

/**
 * sqlite에 마일스톤을 읽고 쓰는 repository다.
 *
 * - 읽기와 쓰기 모두 runExclusive로 같은 연결의 다른 작업이 끝난 뒤에 실행한다
 * - 닫기와 삭제는 같은 트랜잭션 안에서 이슈 요약을 읽고 판단해서, 그 사이 이슈가 바뀌지 못한다
 */
@Injectable()
export class MilestoneRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // 같은 프로젝트에 같은 제목이 있으면 DomainError(MILESTONE_TITLE_TAKEN)
  async create(input: CreateMilestoneInput): Promise<Milestone> {
    const { now, ...fields } = input;

    const insertMilestone = async (manager: EntityManager): Promise<Milestone> => {
      const entity = manager.create(MilestoneEntity, {
        ...fields,
        createdAt: now.toISOString(),
        closedAt: null,
      });
      await this.saveOrThrowTitleTaken({ manager, entity });
      return toMilestoneModel(entity);
    };

    return this.write(insertMilestone);
  }

  async findById(id: number): Promise<Milestone | null> {
    const entity = await this.read((manager) => manager.findOneBy(MilestoneEntity, { id }));
    return entity && toMilestoneModel(entity);
  }

  // 열린 것은 마감 순, 닫힌 것은 그 아래 최근에 닫은 순 (없는 프로젝트면 빈 배열)
  async findByProject(projectId: number): Promise<Milestone[]> {
    const entities = await this.read((manager) =>
      manager.find(MilestoneEntity, { where: { projectId } }),
    );
    return sortMilestones(entities.map(toMilestoneModel));
  }

  // 모든 프로젝트의 마일스톤을 findByProject와 같은 순서로 줌
  async findAll(): Promise<Milestone[]> {
    const entities = await this.read((manager) => manager.find(MilestoneEntity));
    return sortMilestones(entities.map(toMilestoneModel));
  }

  // 없으면 null, 같은 프로젝트에 같은 제목이 있으면 DomainError(MILESTONE_TITLE_TAKEN)
  async update({ id, fields }: UpdateMilestoneInput): Promise<Milestone | null> {
    const updateMilestone = async (manager: EntityManager): Promise<Milestone | null> => {
      const entity = await manager.findOneBy(MilestoneEntity, { id });
      if (!entity) return null;

      Object.assign(entity, fields);
      await this.saveOrThrowTitleTaken({ manager, entity });
      return toMilestoneModel(entity);
    };

    return this.write(updateMilestone);
  }

  // 열린 이슈가 있으면 DomainError(MILESTONE_HAS_OPEN_ISSUES), 이미 닫혔으면 그대로 줌
  async close({ id, now }: CloseMilestoneInput): Promise<Milestone | null> {
    const closeMilestone = async (manager: EntityManager): Promise<Milestone | null> => {
      const entity = await manager.findOneBy(MilestoneEntity, { id });
      if (!entity) return null;

      // 이미 닫혔으면 언제 닫았는지를 바꾸지 않음
      if (entity.closedAt !== null) return toMilestoneModel(entity);

      assertCanCloseMilestone(await readMilestoneIssueSummary({ manager, milestoneId: id }));

      entity.closedAt = now.toISOString();
      await manager.save(entity);
      return toMilestoneModel(entity);
    };

    return this.write(closeMilestone);
  }

  // 이미 열렸으면 그대로 줌
  async reopen(id: number): Promise<Milestone | null> {
    const reopenMilestone = async (manager: EntityManager): Promise<Milestone | null> => {
      const entity = await manager.findOneBy(MilestoneEntity, { id });
      if (!entity) return null;

      entity.closedAt = null;
      await manager.save(entity);
      return toMilestoneModel(entity);
    };

    return this.write(reopenMilestone);
  }

  // 이슈가 있으면 DomainError(MILESTONE_HAS_ISSUES), 없는 마일스톤이면 false
  async delete(id: number): Promise<boolean> {
    const deleteMilestone = async (manager: EntityManager): Promise<boolean> => {
      const entity = await manager.findOneBy(MilestoneEntity, { id });
      if (!entity) return false;

      assertCanDeleteMilestone(await readMilestoneIssueSummary({ manager, milestoneId: id }));

      await manager.delete(MilestoneEntity, { id });
      return true;
    };

    return this.write(deleteMilestone);
  }

  // 저장하다 제목 유일 제약에 걸리면 도메인 오류로 바꿈
  private async saveOrThrowTitleTaken({ manager, entity }: SaveMilestoneParams): Promise<void> {
    try {
      await manager.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) throw new DomainError('MILESTONE_TITLE_TAKEN');
      throw error;
    }
  }

  // 읽기를 같은 연결의 작업 줄 끝에 이어 붙임
  private read<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return runExclusive({ dataSource: this.dataSource, work: () => work(this.dataSource.manager) });
  }

  // 트랜잭션으로 묶은 쓰기를 같은 연결의 작업 줄 끝에 이어 붙임
  private write<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return runExclusive({
      dataSource: this.dataSource,
      work: () => this.dataSource.transaction(work),
    });
  }
}
