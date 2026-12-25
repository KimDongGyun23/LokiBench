import type { Project as ProjectResponse } from '@lokibench/shared/contracts';

// 화면이 쓰는 프로젝트 (서버 응답의 만든 시각을 Date로 바꾼 것)
export interface Project extends Omit<ProjectResponse, 'createdAt'> {
  createdAt: Date;
}
