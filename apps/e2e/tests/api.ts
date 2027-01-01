import {
  type CreateIssueRequest,
  type Issue,
  issueSchema,
  type Milestone,
  milestoneSchema,
  type Project,
  projectSchema,
  type UpdateIssueRequest,
} from '@lokibench/shared/contracts';
import { type APIRequestContext, expect } from '@playwright/test';

// 프로젝트를 추가함 (서버를 끄지 않고 다시 돌려도 이름이 겹치지 않도록 뒤에 시각을 붙임)
export async function addProject(request: APIRequestContext, name: string): Promise<Project> {
  const response = await request.post('/api/projects', {
    data: { name: `${name} ${Date.now()}` },
  });
  expect(response.status()).toBe(201);
  return projectSchema.parse(await response.json());
}

// 마일스톤을 추가할 때 넘기는 값
interface AddMilestoneParams {
  projectId: number;
  title: string;
}

// 제목만 있는 마일스톤을 추가함
export async function addMilestone(
  request: APIRequestContext,
  { projectId, title }: AddMilestoneParams,
): Promise<Milestone> {
  const response = await request.post('/api/milestones', {
    data: {
      projectId,
      title,
      startDate: null,
      due: null,
      background: '',
      solution: '',
      expectedEffect: '',
      memo: '',
    },
  });
  expect(response.status()).toBe(201);
  return milestoneSchema.parse(await response.json());
}

// 이슈를 추가함
export async function addIssue(
  request: APIRequestContext,
  data: CreateIssueRequest,
): Promise<Issue> {
  const response = await request.post('/api/issues', { data });
  expect(response.status()).toBe(201);
  return issueSchema.parse(await response.json());
}

// 이슈를 고침
export async function changeIssue(
  request: APIRequestContext,
  id: number,
  data: UpdateIssueRequest,
): Promise<void> {
  const response = await request.patch(`/api/issues/${id}`, { data });
  expect(response.status()).toBe(200);
}
