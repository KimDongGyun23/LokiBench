import type {
  CreateIssueInput,
  Issue,
  IssueEvent,
  OpenIssueCount,
  StatusEvent,
  UpdateIssueInput,
} from './issue.model';

/**
 * 이슈 repository의 약속이다.
 *
 * - Nest가 추상 클래스를 주입 토큰으로 쓸 수 있어서 interface 대신 abstract class로 둔다
 * - 이슈와 이슈 이력은 늘 함께 바뀌어야 해서 이력도 이 repository가 읽고 쓴다
 */
export abstract class IssueRepository {
  // 다음 번호를 받은 처음 상태의 이슈와 만든 이력 한 줄을 함께 저장함
  abstract create(input: CreateIssueInput): Promise<Issue>;

  // 이슈를 읽어 수정 규칙을 적용하고 바뀐 이슈와 상태 변경 이력을 함께 저장함
  // 없는 이슈면 null, 바뀐 것이 없으면 지금 이슈, 규칙을 어기면 DomainError
  abstract update(input: UpdateIssueInput): Promise<Issue | null>;

  abstract findById(id: number): Promise<Issue | null>;

  // 보드 열 안 순서대로 줌: 상태를 바꾼 시각 오름차순, 같으면 id순 (없는 프로젝트면 빈 배열)
  abstract findByProject(projectId: number): Promise<Issue[]>;

  // 모든 프로젝트의 이슈를 findByProject와 같은 순서로 줌
  abstract findAll(): Promise<Issue[]>;

  abstract findLastEvents(issueId: number, limit: number): Promise<IssueEvent[]>;

  // 모든 이슈의 상태 변경 이력을 시각 오름차순으로 줌 (같으면 id순)
  abstract findStatusEvents(): Promise<StatusEvent[]>;

  // 열린 이슈가 1건 이상인 프로젝트만 프로젝트 id 오름차순으로 줌
  abstract countOpenByProject(): Promise<OpenIssueCount[]>;
}
