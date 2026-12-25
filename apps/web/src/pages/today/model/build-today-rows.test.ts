import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/test/test-data';

import { buildTodayRows } from './build-today-rows';

const MILESTONES = [buildMilestoneModel({ id: 1, title: '책 상세 개편' })];
const ISSUES = [
  buildIssueModel({ id: 1, title: '서평 본문 꾸미기', milestoneId: 1 }),
  buildIssueModel({ id: 2, title: '지출 삭제 고치기', projectId: 2 }),
  buildIssueModel({ id: 3, title: '용어 페이지 검색', projectId: 3 }),
];

describe('오늘 화면의 목록 행 만들기', () => {
  test('행에 이름과 변화를 함께 보이도록 이슈, 프로젝트, 마일스톤과 변화 글자를 붙여 준다', () => {
    // Given
    const changes = {
      closed: [{ issueId: 1, statuses: ['IN_REVIEW' as const, 'DONE' as const], leadDays: 6 }],
      progressed: [{ issueId: 2, statuses: ['TODO' as const, 'IN_PROGRESS' as const] }],
      created: [{ issueId: 3, status: 'TODO' as const }],
    };

    // When
    const rows = buildTodayRows({
      changes,
      issues: ISSUES,
      projects: PROJECT_MODELS,
      milestones: MILESTONES,
    });

    // Then
    expect(rows.closed).toEqual([
      {
        issue: ISSUES[0],
        project: PROJECT_MODELS[0],
        milestone: MILESTONES[0],
        change: 'In review → Done, 총 6d',
      },
    ]);
    expect(rows.progressed).toEqual([
      {
        issue: ISSUES[1],
        project: PROJECT_MODELS[1],
        milestone: null,
        change: 'To do → In progress',
      },
    ]);
    expect(rows.created).toEqual([
      { issue: ISSUES[2], project: PROJECT_MODELS[2], milestone: null, change: 'To do' },
    ]);
  });

  test('화면 전체가 깨지지 않도록 이슈 목록에 없는 줄은 뺀다', () => {
    // Given: 99번은 이슈 목록을 받은 뒤에 생긴 이슈
    const changes = {
      closed: [],
      progressed: [
        { issueId: 99, statuses: ['TODO' as const, 'IN_PROGRESS' as const] },
        { issueId: 2, statuses: ['TODO' as const, 'IN_REVIEW' as const] },
      ],
      created: [{ issueId: 99, status: 'IN_PROGRESS' as const }],
    };

    // When
    const rows = buildTodayRows({
      changes,
      issues: ISSUES,
      projects: PROJECT_MODELS,
      milestones: MILESTONES,
    });

    // Then
    expect(rows.progressed.map(({ issue }) => issue.id)).toEqual([2]);
    expect(rows.created).toEqual([]);
  });
});
