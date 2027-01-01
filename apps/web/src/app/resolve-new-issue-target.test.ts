import { buildMilestoneModel } from '@/test/test-data';

import { resolveNewIssueTarget } from './resolve-new-issue-target';

const PROJECTS = [{ id: 1 }, { id: 2 }, { id: 3 }];
const OPEN_MILESTONE = buildMilestoneModel({ id: 7, title: '책 상세 개편', projectId: 2 });
const CLOSED_MILESTONE = buildMilestoneModel({
  id: 8,
  title: '서평 쓰기',
  projectId: 2,
  closedAt: '2026-10-24T03:00:00.000Z',
});

function resolve(pathname: string, lastCreatedProjectId: number | null = null) {
  return resolveNewIssueTarget({
    pathname,
    projects: PROJECTS,
    readMilestone: (id) => [OPEN_MILESTONE, CLOSED_MILESTONE].find((item) => item.id === id),
    lastCreatedProjectId,
  });
}

describe('새 이슈의 처음 값', () => {
  test.each(['/projects/2', '/projects/2/table'])(
    '보던 프로젝트에 바로 만들도록 프로젝트 화면(%s)에서는 그 프로젝트를 고른다',
    (pathname) => {
      // When, Then
      expect(resolve(pathname, 3)).toEqual({ kind: 'new', projectId: 2, milestoneId: null });
    },
  );

  test('보던 마일스톤에 바로 넣도록 열린 마일스톤 상세에서는 그 프로젝트와 마일스톤을 고른다', () => {
    // When, Then
    expect(resolve('/milestones/7')).toEqual({ kind: 'new', projectId: 2, milestoneId: 7 });
  });

  test('닫힌 마일스톤에는 이슈를 넣을 수 없으므로 닫힌 마일스톤 상세에서는 프로젝트만 고른다', () => {
    // When, Then
    expect(resolve('/milestones/8')).toEqual({ kind: 'new', projectId: 2, milestoneId: null });
  });

  test.each(['/dashboard', '/today', '/milestones', '/milestones/new', '/milestones/99'])(
    '프로젝트를 다시 고르지 않도록 그 밖의 화면(%s)에서는 마지막으로 이슈를 만든 프로젝트를 고른다',
    (pathname) => {
      // When, Then
      expect(resolve(pathname, 3)).toEqual({ kind: 'new', projectId: 3, milestoneId: null });
    },
  );

  test.each([null, 99])(
    '기억한 프로젝트가 없거나 지워졌어도 열리도록 사이드바의 첫 프로젝트를 고른다 (%s)',
    (lastCreatedProjectId) => {
      // When, Then
      expect(resolve('/dashboard', lastCreatedProjectId)).toEqual({
        kind: 'new',
        projectId: 1,
        milestoneId: null,
      });
      expect(resolve('/projects/99', lastCreatedProjectId)).toEqual({
        kind: 'new',
        projectId: 1,
        milestoneId: null,
      });
    },
  );

  test('넣을 프로젝트가 없으면 이슈를 만들 수 없으므로 프로젝트가 하나도 없으면 열지 않는다', () => {
    // When
    const target = resolveNewIssueTarget({
      pathname: '/dashboard',
      projects: [],
      readMilestone: () => undefined,
      lastCreatedProjectId: 3,
    });

    // Then
    expect(target).toBeNull();
  });
});
