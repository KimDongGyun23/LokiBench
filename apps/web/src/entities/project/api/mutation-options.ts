import {
  type CreateProjectRequest,
  projectSchema,
  type UpdateProjectRequest,
} from '@lokibench/shared/contracts';
import { mutationOptions } from '@tanstack/react-query';

import type { ProjectColor } from '@/entities/project/model/colors.constant';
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
      mutationFn: (request: CreateProjectRequest) =>
        apiRequest('/projects', projectSchema, { method: 'POST', body: JSON.stringify(request) }),
      onSuccess: (_project, _request, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),

  changeColor: () =>
    mutationOptions({
      mutationFn: ({ projectId, color }: ChangeProjectColorVariables) =>
        apiRequest(`/projects/${projectId}`, projectSchema, {
          method: 'PATCH',
          body: JSON.stringify({ color } satisfies UpdateProjectRequest),
        }),
      onSuccess: (_project, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),

  rename: () =>
    mutationOptions({
      mutationFn: ({ projectId, name }: RenameProjectVariables) =>
        apiRequest(`/projects/${projectId}`, projectSchema, {
          method: 'PATCH',
          body: JSON.stringify({ name } satisfies UpdateProjectRequest),
        }),
      onSuccess: (_project, _variables, _onMutateResult, { client }) =>
        client.invalidateQueries({ queryKey: projectQueries.all() }),
    }),
};
