import type { CreateProjectCommand, Project, UpdateProjectCommand } from './project.model';

/**
 * 프로젝트 repository의 약속이다.
 *
 * - Nest가 추상 클래스를 주입 토큰으로 쓸 수 있어서 interface 대신 abstract class로 둔다
 */
export abstract class ProjectRepository {
  // 만든 순서(createdAt, 같으면 id 오름차순)로 줌
  abstract findAll(): Promise<Project[]>;

  abstract findById(id: number): Promise<Project | null>;

  abstract findByName(name: string): Promise<Project | null>;

  abstract create(input: CreateProjectCommand): Promise<Project>;

  // 없는 id면 예외 대신 null을 줘서 service가 PROJECT_NOT_FOUND로 바꾸게 함
  abstract update(id: number, changes: UpdateProjectCommand): Promise<Project | null>;
}
