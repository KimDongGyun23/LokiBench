import type {
  CloseMilestoneInput,
  CreateMilestoneInput,
  Milestone,
  UpdateMilestoneInput,
} from './milestone.model';

/**
 * 마일스톤 repository의 약속이다.
 *
 * - Nest가 추상 클래스를 주입 토큰으로 쓸 수 있어서 interface 대신 abstract class로 둔다
 */
export abstract class MilestoneRepository {
  // 같은 프로젝트에 같은 제목이 있으면 DomainError(MILESTONE_TITLE_TAKEN)
  abstract create(input: CreateMilestoneInput): Promise<Milestone>;

  abstract findById(id: number): Promise<Milestone | null>;

  // 열린 것은 마감 순, 닫힌 것은 그 아래 최근에 닫은 순 (없는 프로젝트면 빈 배열)
  abstract findByProject(projectId: number): Promise<Milestone[]>;

  // 모든 프로젝트의 마일스톤을 findByProject와 같은 순서로 줌
  abstract findAll(): Promise<Milestone[]>;

  // 없으면 null, 같은 프로젝트에 같은 제목이 있으면 DomainError(MILESTONE_TITLE_TAKEN)
  abstract update(input: UpdateMilestoneInput): Promise<Milestone | null>;

  // 열린 이슈가 있으면 DomainError(MILESTONE_HAS_OPEN_ISSUES), 이미 닫혔으면 그대로 줌
  abstract close(input: CloseMilestoneInput): Promise<Milestone | null>;

  // 이미 열렸으면 그대로 줌
  abstract reopen(id: number): Promise<Milestone | null>;

  // 이슈가 있으면 DomainError(MILESTONE_HAS_ISSUES), 없는 마일스톤이면 false
  abstract delete(id: number): Promise<boolean>;
}
