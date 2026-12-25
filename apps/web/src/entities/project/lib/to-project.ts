import type { Project as ProjectResponse } from '@lokibench/shared/contracts';

import type { Project } from '@/entities/project/model/types';

/**
 * 서버가 준 프로젝트를 화면이 쓰는 프로젝트로 바꾼다. (만든 시각만 Date로 바꿈)
 *
 * @param response 서버 응답의 프로젝트
 * @returns 화면이 쓰는 프로젝트
 */
export function toProject(response: ProjectResponse): Project {
  return { ...response, createdAt: new Date(response.createdAt) };
}
