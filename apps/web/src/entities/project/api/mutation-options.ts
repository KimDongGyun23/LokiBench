import { type CreateProjectRequest, type UpdateProjectRequest } from '@lokibench/shared/contracts';
import { projectSchema } from '@lokibench/shared/contracts';
import type { ProjectColor } from '@lokibench/shared/domain';
import { mutationOptions } from '@tanstack/react-query';

import { toProject } from '@/entities/project/lib/to-project';
import { apiRequest } from '@/shared/api/api-client';

import { projectQueries } from './query-options';

// 색 변경에 넘길 값
interface ChangeProjectColorVariables {
  projectId: number;
  color: ProjectColor;
}

// 이름 변경에 넘길 값
interface RenameProjectVariables {
  projectId: number;
  name: string;
}

// 프로젝트 변경 설정 모음
export const projectMutations = {
  create: () =>
    mutationOptions({
      mutationFn: async (request: CreateProjectRequest) => {
        const response = await apiRequest('/projects', projectSchema, {
          method: 'POST',
          body: JSON.stringify(request),
        });
        return toProject(response);
      },
      onSuccess: (_project, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),

  changeColor: () =>
    mutationOptions({
      mutationFn: async ({ projectId, color }: ChangeProjectColorVariables) => {
        const response = await apiRequest(`/projects/${projectId}`, projectSchema, {
          method: 'PATCH',
          body: JSON.stringify({ color } satisfies UpdateProjectRequest),
        });
        return toProject(response);
      },
      onSuccess: (_project, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),

  rename: () =>
    mutationOptions({
      mutationFn: async ({ projectId, name }: RenameProjectVariables) => {
        const response = await apiRequest(`/projects/${projectId}`, projectSchema, {
          method: 'PATCH',
          body: JSON.stringify({ name } satisfies UpdateProjectRequest),
        });
        return toProject(response);
      },
      onSuccess: (_project, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),
};
