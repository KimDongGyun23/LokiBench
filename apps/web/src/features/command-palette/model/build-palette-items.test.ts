import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/test/test-data';

import { buildPaletteItems, type PaletteItem } from './build-palette-items';

const MILESTONES = [
  buildMilestoneModel({ id: 1, title: '책 상세 개편' }),
  buildMilestoneModel({ id: 2, title: '가계부 상세 통계', projectId: 2 }),
  buildMilestoneModel({
    id: 3,
    title: '상세 검색',
    projectId: 3,
    closedAt: '2026-10-24T03:00:00.000Z',
  }),
];

const ISSUES = [
  buildIssueModel({ id: 11, title: '책 상세 칸 더하기', milestoneId: 1, status: 'IN_PROGRESS' }),
  buildIssueModel({ id: 12, title: '완독 배지', milestoneId: 1 }),
  buildIssueModel({ id: 13, title: 'Sitemap 고치기', projectId: 3, status: 'DONE' }),
  buildIssueModel({ id: 111, title: '지출 삭제 고치기', projectId: 2, milestoneId: 2 }),
];

function build(query: string, issues = ISSUES) {
  return buildPaletteItems({ query, issues, milestones: MILESTONES, projects: PROJECT_MODELS });
}

// 결과를 "묶음: 이름" 글자로 줄여 순서를 한눈에 견줌
function summarize(items: PaletteItem[]) {
  return items.map((item) => {
    switch (item.kind) {
      case 'create-issue':
      case 'navigate':
        return `${item.group}: ${item.label}`;
      case 'issue':
        return `${item.group}: #${item.issue.number}`;
      case 'status':
        return `${item.group}: #${item.issue.number} → ${item.status}`;
      case 'milestone':
        return `${item.group}: ${item.milestone.title}`;
    }
  });
}

describe('빈 검색', () => {
  test('찾기 전에 할 수 있는 일을 보이도록 새 이슈 만들기와 사이드바 순서의 이동만 준다', () => {
    // When
    const items = build('  ');

    // Then
    expect(summarize(items)).toEqual([
      '동작: 새 이슈 만들기',
      '이동: 독서 기록',
      '이동: 가계부',
      '이동: 블로그',
      '이동: 대시보드',
      '이동: 오늘',
      '이동: 주간',
      '이동: 월간',
      '이동: 마일스톤 관리',
      '이동: 프로젝트 관리',
    ]);
  });

  test('고르면 그 화면으로 가도록 이동 줄은 주소를 갖고, 프로젝트 줄은 색 점을 그릴 프로젝트를 갖는다', () => {
    // When
    const items = build('').filter((item) => item.kind === 'navigate');

    // Then
    expect(items[0]).toMatchObject({ to: '/projects/1', project: PROJECT_MODELS[0] });
    expect(items[3]).toMatchObject({ to: '/dashboard', project: null });
    expect(items.at(-1)).toMatchObject({ to: '/projects-admin', project: null });
  });
});

describe('이슈 찾기', () => {
  test.each(['11', '#11'])(
    '번호를 알면 바로 찾도록 번호가 정확히 같은 이슈를 맨 앞에 준다 (%s)',
    (query) => {
      // When
      const issues = build(query).filter((item) => item.kind === 'issue');

      // Then
      expect(issues.map(({ issue }) => issue.number)).toEqual([11]);
    },
  );

  test('번호 일부로 엉뚱한 이슈가 나오지 않도록 번호는 통째로 같을 때만 맞는 것으로 본다', () => {
    // When
    const issues = build('1').filter((item) => item.kind === 'issue');

    // Then
    expect(issues).toEqual([]);
  });

  test('기억나는 낱말로 찾도록 제목에 검색어가 들어 있으면 대소문자와 앞뒤 공백에 상관없이 준다', () => {
    // When
    const issues = build('  sitemap ').filter((item) => item.kind === 'issue');

    // Then
    expect(issues.map(({ issue }) => issue.number)).toEqual([13]);
    expect(issues[0].project).toBe(PROJECT_MODELS[2]);
  });

  test('목록이 길어지지 않도록 이슈는 최근에 만든 것부터 여섯 개까지만 준다', () => {
    // Given
    const many = Array.from({ length: 8 }, (_, index) =>
      buildIssueModel({ id: index + 1, title: `서평 ${index + 1}`, status: 'DONE' }),
    );

    // When
    const issues = build('서평', many).filter((item) => item.kind === 'issue');

    // Then
    expect(issues.map(({ issue }) => issue.number)).toEqual([8, 7, 6, 5, 4, 3]);
  });

  test('번호로 찾은 이슈가 밀리지 않도록 번호가 같은 이슈는 제목만 맞는 이슈보다 앞에 둔다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 12, title: '완독 배지', status: 'DONE' }),
      buildIssueModel({ id: 40, title: '12월 독서 목표', status: 'DONE' }),
    ];

    // When
    const found = build('12', issues).filter((item) => item.kind === 'issue');

    // Then
    expect(found.map(({ issue }) => issue.number)).toEqual([12, 40]);
  });

  test('낱말에 섞인 숫자로 번호를 찾지 않도록 검색어 전체가 번호일 때만 번호로 찾는다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 12, title: '완독 배지', status: 'DONE' }),
      buildIssueModel({ id: 40, title: '12월 독서 목표', status: 'DONE' }),
    ];

    // When
    const found = build('12월', issues).filter((item) => item.kind === 'issue');

    // Then
    expect(found.map(({ issue }) => issue.number)).toEqual([40]);
  });
});

describe('상태 바꾸기', () => {
  test('찾은 자리에서 바로 옮기도록 열린 이슈 바로 아래에 지금 상태를 뺀 세 상태를 순서대로 준다', () => {
    // When
    const items = build('책 상세 칸');

    // Then
    expect(summarize(items)).toEqual([
      '이슈: #11',
      '동작: #11 → TODO',
      '동작: #11 → IN_REVIEW',
      '동작: #11 → DONE',
    ]);
  });

  test('닫힌 이슈는 수정 창에서 다시 열도록 닫힌 이슈 아래에는 상태 바꾸기를 주지 않는다', () => {
    // When
    const items = build('sitemap');

    // Then
    expect(summarize(items)).toEqual(['이슈: #13']);
  });

  test('어느 이슈의 동작인지 알 수 있도록 이슈가 여럿이면 이슈마다 제 동작이 바로 뒤따른다', () => {
    // When
    const items = build('고치기');

    // Then
    expect(summarize(items)).toEqual([
      '이슈: #111',
      '동작: #111 → IN_PROGRESS',
      '동작: #111 → IN_REVIEW',
      '동작: #111 → DONE',
      '이슈: #13',
    ]);
  });
});

describe('마일스톤, 동작, 이동 찾기', () => {
  test('묶음을 찾아가도록 이름에 검색어가 든 마일스톤을 닫힌 것까지, 열린 것 먼저 이름순으로 준다', () => {
    // When
    const milestones = build('상세').filter((item) => item.kind === 'milestone');

    // Then
    expect(milestones.map(({ milestone }) => milestone.title)).toEqual([
      '가계부 상세 통계',
      '책 상세 개편',
      '상세 검색',
    ]);
  });

  test('남은 일을 가늠하도록 마일스톤 줄은 그 마일스톤의 열린 이슈 수를 갖는다', () => {
    // Given
    const issues = [
      ...ISSUES,
      buildIssueModel({ id: 14, title: '표지 넣기', milestoneId: 1, status: 'DONE' }),
    ];

    // When
    const [milestone] = build('책 상세 개편', issues).filter((item) => item.kind === 'milestone');

    // Then
    expect(milestone.openIssueCount).toBe(2);
    expect(milestone.project).toBe(PROJECT_MODELS[0]);
  });

  test('남은 일이 없다고 오해하지 않도록 이슈 목록을 받지 못했으면 열린 이슈 수를 비워 둔다', () => {
    // When
    const items = buildPaletteItems({
      query: '책 상세 개편',
      issues: null,
      milestones: MILESTONES,
      projects: PROJECT_MODELS,
    });

    // Then
    expect(summarize(items)).toEqual(['마일스톤: 책 상세 개편']);
    expect(items[0]).toMatchObject({ openIssueCount: null });
  });

  test('한 번의 검색으로 고르도록 이슈, 마일스톤, 동작, 이동 순으로 이름이 맞는 것을 모두 준다', () => {
    // When
    const items = build('가계부');

    // Then
    expect(summarize(items)).toEqual(['마일스톤: 가계부 상세 통계', '이동: 가계부']);
  });

  test('이름으로 동작과 화면을 찾도록 새 이슈 만들기와 화면 이름도 검색어로 거른다', () => {
    // When, Then
    expect(summarize(build('새 이슈'))).toEqual(['동작: 새 이슈 만들기']);
    expect(summarize(build('관리'))).toEqual(['이동: 마일스톤 관리', '이동: 프로젝트 관리']);
  });

  test('보이지 않는 글자로 엉뚱한 줄이 나오지 않도록 단축키 글자나 색 이름으로는 찾지 않는다', () => {
    // When, Then
    expect(build('c')).toEqual([]);
    expect(build('indigo')).toEqual([]);
  });

  test('그릴 수 없는 줄이 생기지 않도록 프로젝트를 찾지 못한 이슈와 마일스톤은 뺀다', () => {
    // Given
    const issues = [buildIssueModel({ id: 50, title: '주인 없는 서평', projectId: 99 })];

    // When
    const items = buildPaletteItems({
      query: '서평',
      issues,
      milestones: [buildMilestoneModel({ id: 9, title: '서평 쓰기', projectId: 99 })],
      projects: PROJECT_MODELS,
    });

    // Then
    expect(items).toEqual([]);
  });
});
