import { type Project as ProjectResponse, projectSchema } from '@lokibench/shared/contracts';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { toProject } from '@/entities/project/lib/to-project';
import { apiRequest } from '@/shared/api/api-client';

// 캐시에는 서버가 준 문자열을 그대로 두고 화면이 꺼낼 때 바꿈 (함수를 밖에 두어야 캐시가 그대로일 때 다시 바꾸지 않음)
const selectProjects = (responses: ProjectResponse[]) => responses.map(toProject);

// 프로젝트 조회 설정 모음
export const projectQueries = {
  all: () => ['projects'] as const,
  list: () =>
    queryOptions({
      queryKey: [...projectQueries.all(), 'list'],
      queryFn: () => apiRequest('/projects', z.array(projectSchema)),
      select: selectProjects,
    }),
};
