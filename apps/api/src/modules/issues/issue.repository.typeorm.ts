import { CLOSED_ISSUE_STATUS, INITIAL_ISSUE_STATUS } from '@lokibench/shared/values';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';

import { runExclusive } from '@/database/utils/run-exclusive';
import { readMilestoneGuard } from '@/modules/milestones/milestone.reader';

import { IssueEntity } from './issue.entity';
import {
  toIssueEntityUpdate,
  toIssueEventModel,
  toIssueModel,
  toOpenIssueCountModel,
  toStatusEventEntity,
} from './issue.mapper';
import type {
  CreateIssueInput,
  Issue,
  IssueEvent,
  MoveIssueInput,
  OpenIssueCount,
  UpdateIssueInput,
} from './issue.model';
import { IssueRepository } from './issue.repository';
import { applyIssueMove, applyIssueUpdate, assertIssueFitsMilestone } from './issue.rules';
import { IssueCounterEntity } from './issue-counter.entity';
import { IssueEventEntity } from './issue-event.entity';

// 번호 카운터 테이블의 하나뿐인 행 id
const ISSUE_COUNTER_ID = 1;

// 마일스톤에 들어가도 되는지 볼 때 넘기는 값
interface MilestoneFitParams {
  manager: EntityManager;
  milestoneId: number | null;
  issue: Pick<Issue, 'projectId' | 'status'>;
}

/**
 * sqlite에 이슈와 이슈 이력을 읽고 쓰는 repository 구현체다.
 *
 * - 읽기와 쓰기 모두 runExclusive로 같은 연결의 다른 작업이 끝난 뒤에 실행한다
 * - 쓰기 셋은 같은 트랜잭션 안에서 마일스톤 상태를 읽고 판단해서, 그 사이 마일스톤이 닫히거나 지워지지 못한다
 * - 수정은 이슈를 읽고 규칙을 따지고 저장하는 일을 한 트랜잭션으로 묶어, 겹친 수정도 앞 수정이 저장한 값으로 판단한다
 */
@Injectable()
export class TypeOrmIssueRepository extends IssueRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async create(input: CreateIssueInput): Promise<Issue> {
    const saveNewIssue = async (manager: EntityManager): Promise<Issue> => {
      // 없는 마일스톤 id로 먼저 저장하면 외래 키 오류가 나므로 저장 전에 검사함
      await this.assertFitsMilestone({
        manager,
        milestoneId: input.milestoneId,
        issue: { projectId: input.projectId, status: INITIAL_ISSUE_STATUS },
      });

      const number = await this.incrementIssueCounter(manager);
      const at = input.now.toISOString();

      const issue = manager.create(IssueEntity, {
        projectId: input.projectId,
        number,
        title: input.title,
        due: input.due,
        milestoneId: input.milestoneId,
        status: INITIAL_ISSUE_STATUS,
        statusChangedAt: at,
        createdAt: at,
        closedAt: null,
      });
      await manager.save(issue);
      await manager.insert(IssueEventEntity, {
        issueId: issue.id,
        at,
        kind: 'CREATED',
        payload: null,
      });

      return toIssueModel(issue);
    };

    return this.write(saveNewIssue);
  }

  async update({ id, changes, now }: UpdateIssueInput): Promise<Issue | null> {
    const updateIssue = async (manager: EntityManager): Promise<Issue | null> => {
      const entity = await manager.findOneBy(IssueEntity, { id });
      if (!entity) return null;

      const current = toIssueModel(entity);
      const result = applyIssueUpdate(current, changes, now);

      // 지금과 같은 값만 왔으면 아무것도 적지 않음
      if (result.kind === 'unchanged') return current;

      const { issue, event } = result;
      await this.assertFitsMilestone({ manager, milestoneId: issue.milestoneId, issue });
      await manager.update(IssueEntity, { id }, toIssueEntityUpdate(issue));

      // 상태가 바뀌었을 때만 이력을 남김
      if (event !== null) {
        await manager.insert(IssueEventEntity, toStatusEventEntity({ issueId: id, event }));
      }

      return issue;
    };

    return this.write(updateIssue);
  }

  async move({ id, move, now }: MoveIssueInput): Promise<Issue | null> {
    const moveIssue = async (manager: EntityManager): Promise<Issue | null> => {
      const entity = await manager.findOneBy(IssueEntity, { id });
      if (!entity) return null;

      const { issue, event } = applyIssueMove(toIssueModel(entity), move, now);
      await this.assertFitsMilestone({ manager, milestoneId: issue.milestoneId, issue });
      await manager.update(IssueEntity, { id }, toIssueEntityUpdate(issue));

      // 상태가 바뀌었을 때만 이력을 남김
      if (event !== null) {
        await manager.insert(IssueEventEntity, toStatusEventEntity({ issueId: id, event }));
      }

      return issue;
    };

    return this.write(moveIssue);
  }

  async findById(id: number): Promise<Issue | null> {
    const entity = await this.read((manager) => manager.findOneBy(IssueEntity, { id }));
    return entity && toIssueModel(entity);
  }

  async findByProject(projectId: number): Promise<Issue[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEntity, {
        where: { projectId },
        order: { statusChangedAt: 'ASC', id: 'ASC' },
      }),
    );
    return entities.map(toIssueModel);
  }

  async findLastEvents(issueId: number, limit: number): Promise<IssueEvent[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEventEntity, { where: { issueId }, order: { id: 'DESC' }, take: limit }),
    );
    return entities.map(toIssueEventModel);
  }

  async countOpenByProject(): Promise<OpenIssueCount[]> {
    const rows: unknown[] = await this.read((manager) =>
      manager
        .createQueryBuilder(IssueEntity, 'issue')
        .select('issue.projectId', 'projectId')
        .addSelect('COUNT(*)', 'count')
        .where('issue.status != :closed', { closed: CLOSED_ISSUE_STATUS })
        .groupBy('issue.projectId')
        .orderBy('issue.projectId', 'ASC')
        .getRawMany(),
    );
    return rows.map(toOpenIssueCountModel);
  }

  // 저장하려는 이슈가 그 마일스톤에 들어가도 되는지 같은 트랜잭션 안에서 읽어 판단함 (미지정이면 볼 것이 없음)
  private async assertFitsMilestone({
    manager,
    milestoneId,
    issue,
  }: MilestoneFitParams): Promise<void> {
    if (milestoneId === null) return;

    const guard = await readMilestoneGuard({ manager, milestoneId });
    assertIssueFitsMilestone({ issue, guard });
  }

  // 번호 카운터를 1 올리고 올린 값을 반환함 (새 이슈의 번호로 씀)
  private async incrementIssueCounter(manager: EntityManager): Promise<number> {
    await manager.increment(IssueCounterEntity, { id: ISSUE_COUNTER_ID }, 'value', 1);
    const counter = await manager.findOneByOrFail(IssueCounterEntity, { id: ISSUE_COUNTER_ID });
    return counter.value;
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
