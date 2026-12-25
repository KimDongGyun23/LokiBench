import { CLOSED_ISSUE_STATUS, INITIAL_ISSUE_STATUS } from '@lokibench/shared/domain';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { And, DataSource, type EntityManager, LessThan, MoreThanOrEqual } from 'typeorm';

import { runExclusive } from '@/database/utils/run-exclusive';
import { readMilestoneGuard } from '@/modules/milestones/milestone.reader';

import {
  IssueCounterEntity,
  IssueEntity,
  IssueEventEntity,
  toCreatedEventEntity,
  toIssueEntityUpdate,
  toIssueEventModel,
  toIssueModel,
  toNewIssueEntity,
  toOpenIssueCountModel,
  toStatusEventEntity,
} from './issue.entity';
import type {
  CreateIssueInput,
  DayRange,
  Issue,
  IssueEvent,
  OpenIssueCount,
  StatusEvent,
  UpdateIssueInput,
} from './issue.model';
import { applyIssueUpdate, assertIssueFitsMilestone, buildNewIssue } from './issue.rules';

// 번호 카운터 테이블의 하나뿐인 행 id
const ISSUE_COUNTER_ID = 1;

// 마일스톤에 들어가도 되는지 볼 때 넘기는 값
interface MilestoneFitParams {
  manager: EntityManager;
  milestoneId: number | null;
  issue: Pick<Issue, 'projectId' | 'status'>;
}

/**
 * sqlite에 이슈와 이슈 이력을 읽고 쓰는 repository다.
 *
 * - 이슈와 이슈 이력은 늘 함께 바뀌어야 해서 이력도 이 repository가 읽고 쓴다
 *
 * - 읽기와 쓰기 모두 runExclusive로 같은 연결의 다른 작업이 끝난 뒤에 실행한다
 * - 쓰기 셋은 같은 트랜잭션 안에서 마일스톤 상태를 읽고 판단해서, 그 사이 마일스톤이 닫히거나 지워지지 못한다
 * - 수정은 이슈를 읽고 규칙을 따지고 저장하는 일을 한 트랜잭션으로 묶어, 겹친 수정도 앞 수정이 저장한 값으로 판단한다
 */
@Injectable()
export class IssueRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // 다음 번호를 받은 처음 상태의 이슈와 만든 이력 한 줄을 함께 저장함
  async create(input: CreateIssueInput): Promise<Issue> {
    const saveNewIssue = async (manager: EntityManager): Promise<Issue> => {
      // 없는 마일스톤 id로 먼저 저장하면 외래 키 오류가 나므로 저장 전에 검사함
      await this.assertFitsMilestone({
        manager,
        milestoneId: input.milestoneId,
        issue: { projectId: input.projectId, status: INITIAL_ISSUE_STATUS },
      });

      const number = await this.incrementIssueCounter(manager);
      const newIssue = buildNewIssue({ input, number });

      const issue = manager.create(IssueEntity, toNewIssueEntity(newIssue));
      await manager.save(issue);
      await manager.insert(
        IssueEventEntity,
        toCreatedEventEntity({ issueId: issue.id, at: newIssue.createdAt }),
      );

      return toIssueModel(issue);
    };

    return this.write(saveNewIssue);
  }

  // 이슈를 읽어 수정 규칙을 적용하고 바뀐 이슈와 상태 변경 이력을 함께 저장함
  // 없는 이슈면 null, 바뀐 것이 없으면 지금 이슈, 규칙을 어기면 DomainError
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

  async findById(id: number): Promise<Issue | null> {
    const entity = await this.read((manager) => manager.findOneBy(IssueEntity, { id }));
    return entity && toIssueModel(entity);
  }

  // 보드 열 안 순서대로 줌: 상태를 바꾼 시각 오름차순, 같으면 id순 (없는 프로젝트면 빈 배열)
  async findByProject(projectId: number): Promise<Issue[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEntity, {
        where: { projectId },
        order: { statusChangedAt: 'ASC', id: 'ASC' },
      }),
    );
    return entities.map(toIssueModel);
  }

  // 모든 프로젝트의 이슈를 findByProject와 같은 순서로 줌
  async findAll(): Promise<Issue[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEntity, { order: { statusChangedAt: 'ASC', id: 'ASC' } }),
    );
    return entities.map(toIssueModel);
  }

  async findLastEvents(issueId: number, limit: number): Promise<IssueEvent[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEventEntity, { where: { issueId }, order: { id: 'DESC' }, take: limit }),
    );
    return entities.map(toIssueEventModel);
  }

  // 모든 이슈의 상태 변경 이력을 시각 오름차순으로 줌 (같으면 id순)
  async findStatusEvents(): Promise<StatusEvent[]> {
    const entities = await this.read((manager) =>
      manager.find(IssueEventEntity, {
        where: { kind: 'STATUS' },
        order: { at: 'ASC', id: 'ASC' },
      }),
    );
    return entities
      .map(toIssueEventModel)
      .filter((event): event is StatusEvent => event.kind === 'STATUS');
  }

  // 범위 안의 상태 변경 이력을 시각 오름차순으로 줌 (같으면 id순, 시작 시각은 넣고 끝 시각은 뺌)
  async findStatusEventsBetween({ start, end }: DayRange): Promise<StatusEvent[]> {
    // 시각을 UTC ISO 글자로 저장해서 글자 비교가 시각 비교와 같음
    const entities = await this.read((manager) =>
      manager.find(IssueEventEntity, {
        where: {
          kind: 'STATUS',
          at: And(MoreThanOrEqual(start.toISOString()), LessThan(end.toISOString())),
        },
        order: { at: 'ASC', id: 'ASC' },
      }),
    );
    return entities
      .map(toIssueEventModel)
      .filter((event): event is StatusEvent => event.kind === 'STATUS');
  }

  // 열린 이슈가 1건 이상인 프로젝트만 프로젝트 id 오름차순으로 줌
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
