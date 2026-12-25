import type { ProjectColor } from '@lokibench/shared/domain';

// service와 repository가 다루는 프로젝트
export interface Project {
  id: number;
  name: string;
  color: ProjectColor;
  createdAt: Date;
}

// 새 프로젝트를 만들 때 넘기는 값 (색은 저장소가 고름)
export type CreateProjectCommand = Pick<Project, 'name'>;

// 프로젝트를 바꿀 때 넘기는 값
export type UpdateProjectCommand = Partial<Pick<Project, 'name' | 'color'>>;
