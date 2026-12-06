import { Injectable } from '@nestjs/common';

import { DomainError } from '@/errors/domain-error';
import { ProjectRepository } from '@/modules/projects/project.repository';

import type {
  CreateIssueCommand,
  Issue,
  IssueChanges,
  IssueMove,
  OpenIssueCount,
} from './issue.model';
import { IssueRepository } from './issue.repository';

/**
 * 이슈 만들기, 조회, 수정, 열린 이슈 수 조회를 처리한다.
 */
@Injectable()
export class IssuesService {
  constructor(
    private readonly repository: IssueRepository,
    private readonly projects: ProjectRepository,
  ) {}

  /**
   * 프로젝트에 새 이슈를 만든다.
   *
   * @param command 이슈를 만들 프로젝트, 공백이 지워진 제목, 마감, 마일스톤
   * @returns 저장된 이슈
   * @throws {DomainError} PROJECT_NOT_FOUND, MILESTONE_NOT_FOUND, MILESTONE_PROJECT_MISMATCH, MILESTONE_CLOSED
   */
  async create(command: CreateIssueCommand): Promise<Issue> {
    // 주인 없는 이슈가 생기지 않도록 프로젝트부터 확인함
    const project = await this.projects.findById(command.projectId);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');

    return this.repository.create({
      projectId: command.projectId,
      title: command.title,
      due: command.due ?? null,
      milestoneId: command.milestoneId ?? null,
      now: new Date(),
    });
  }

  /**
   * id로 이슈 하나를 준다.
   *
   * @param id 이슈 id (번호가 아님)
   * @returns 찾은 이슈
   * @throws {DomainError} ISSUE_NOT_FOUND
   */
  async get(id: number): Promise<Issue> {
    const issue = await this.repository.findById(id);
    if (!issue) throw new DomainError('ISSUE_NOT_FOUND');

    return issue;
  }

  /**
   * 이슈의 제목, 마감, 상태, 마일스톤을 바꾼다.
   *
   * - 두 탭에서 고치면 나중 저장이 이긴다 (혼자 쓰는 앱이라 충돌을 검사하지 않음)
   * - 바뀐 것이 없으면 아무것도 적지 않고 지금 이슈를 그대로 준다
   *
   * @param id 바꿀 이슈 id
   * @param changes 바꿀 칸
   * @returns 바뀐 이슈 (바뀐 것이 없으면 지금 이슈)
   * @throws {DomainError} ISSUE_NOT_FOUND, ISSUE_CLOSED, ISSUE_TRANSITION_NOT_ALLOWED
   */
  async update(id: number, changes: IssueChanges): Promise<Issue> {
    const saved = await this.repository.update({ id, changes, now: new Date() });
    if (!saved) throw new DomainError('ISSUE_NOT_FOUND');

    return saved;
  }

  /**
   * 보드에서 끌어 옮긴 자리로 이슈의 상태와 마일스톤을 바꾼다.
   *
   * - 이웃한 상태로만 옮길 수 있고, 닫힌 이슈는 다른 마일스톤으로 갈 수 없다
   *
   * @param id 옮길 이슈 id
   * @param move 옮긴 뒤의 상태와 마일스톤
   * @returns 옮긴 이슈
   * @throws {DomainError} ISSUE_NOT_FOUND, ISSUE_CLOSED, ISSUE_TRANSITION_NOT_ALLOWED, MILESTONE_NOT_FOUND, MILESTONE_PROJECT_MISMATCH, MILESTONE_CLOSED
   */
  async move(id: number, move: IssueMove): Promise<Issue> {
    const moved = await this.repository.move({ id, move, now: new Date() });
    if (!moved) throw new DomainError('ISSUE_NOT_FOUND');

    return moved;
  }

  /**
   * 프로젝트의 이슈를 보드 열 안 순서(상태를 바꾼 시각, id)대로 준다.
   *
   * @param projectId 프로젝트 id (없는 프로젝트면 빈 배열)
   * @returns 그 프로젝트의 이슈 목록
   */
  listByProject(projectId: number): Promise<Issue[]> {
    return this.repository.findByProject(projectId);
  }

  /**
   * 프로젝트별 열린 이슈 수를 준다.
   *
   * @returns 열린 이슈가 1건 이상인 프로젝트의 수 (없는 프로젝트는 화면이 0으로 봄)
   */
  countOpenByProject(): Promise<OpenIssueCount[]> {
    return this.repository.countOpenByProject();
  }
}
