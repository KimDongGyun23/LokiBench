import { isIssueClosed, ISSUE_STATUSES, type IssueStatus } from '@lokibench/shared/domain';

import type { Issue } from '@/entities/issue/model/schema';
import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import type { Milestone } from '@/entities/milestone/model/types';
import type { Project } from '@/entities/project/model/types';

// 검색어가 있을 때 보일 이슈의 최대 개수
const ISSUE_RESULT_LIMIT = 6;

// 새 이슈 창을 여는 동작의 이름
const CREATE_ISSUE_LABEL = '새 이슈 만들기';

// 이동할 수 있는 화면 (사이드바에 놓인 순서)
const PAGES = [
  { to: '/dashboard', label: '대시보드' },
  { to: '/today', label: '오늘' },
  { to: '/week', label: '주간' },
  { to: '/month', label: '월간' },
  { to: '/milestones', label: '마일스톤 관리' },
  { to: '/projects-admin', label: '프로젝트 관리' },
];

// 팔레트 결과의 묶음 머리
export type PaletteGroup = '동작' | '이동' | '이슈' | '마일스톤';

// 팔레트 결과의 한 줄 (group이 앞 줄과 다르면 그 위에 묶음 머리를 그림)
export type PaletteItem = { id: string; group: PaletteGroup } & (
  | { kind: 'create-issue'; label: string }
  | { kind: 'navigate'; label: string; to: string; project: Project | null }
  | { kind: 'issue'; issue: Issue; project: Project }
  | { kind: 'status'; issue: Issue; status: IssueStatus }
  | { kind: 'milestone'; milestone: Milestone; project: Project; openIssueCount: number | null }
);

interface BuildPaletteItemsParams {
  // 검색칸에 친 글자
  query: string;
  // 아직 받지 못했으면 null
  issues: Issue[] | null;
  milestones: Milestone[];
  // 사이드바 순서의 프로젝트
  projects: Project[];
}

/**
 * 검색어로 팔레트에 보일 줄을 만든다.
 *
 * - 검색어가 비면 새 이슈 만들기와 이동(프로젝트들, 화면들)만 준다
 * - 검색어가 있으면 이슈, 마일스톤, 이름이 맞는 동작과 이동 순으로 준다
 *   - 이슈는 번호가 통째로 같거나(#은 떼고 봄) 제목에 검색어가 든 것. 번호가 같은 것이 맨 앞, 그다음 번호가 큰 것부터 여섯 개까지
 *   - 열린 이슈 바로 뒤에는 지금 상태를 뺀 세 상태로 옮기는 동작이 붙는다
 *   - 마일스톤은 열린 것 먼저, 그 안에서 이름순. 이슈 목록을 받지 못했으면 열린 이슈 수는 null
 * - 화면에 보이는 이름만 찾는다 (대소문자와 앞뒤 공백은 가리지 않음)
 * - 프로젝트를 찾지 못한 이슈와 마일스톤은 뺀다
 *
 * @param params.query 검색어
 * @param params.issues 모든 이슈, 받지 못했으면 null
 * @param params.milestones 모든 마일스톤
 * @param params.projects 모든 프로젝트
 * @returns 위에서 아래로 그릴 줄
 */
export function buildPaletteItems({
  query,
  issues,
  milestones,
  projects,
}: BuildPaletteItemsParams): PaletteItem[] {
  const keyword = query.trim().toLowerCase();
  const isMatched = (name: string) => name.toLowerCase().includes(keyword);
  const findProject = (projectId: number) => projects.find(({ id }) => id === projectId);

  const actionItems: PaletteItem[] = isMatched(CREATE_ISSUE_LABEL)
    ? [{ id: 'create-issue', group: '동작', kind: 'create-issue', label: CREATE_ISSUE_LABEL }]
    : [];
  const navigateItems: PaletteItem[] = [
    ...projects.map((project) => ({ to: `/projects/${project.id}`, label: project.name, project })),
    ...PAGES.map((page) => ({ ...page, project: null })),
  ].flatMap(({ to, label, project }) =>
    isMatched(label)
      ? [{ id: `navigate:${to}`, group: '이동', kind: 'navigate', to, label, project }]
      : [],
  );

  if (keyword === '') return [...actionItems, ...navigateItems];

  const numberKeyword = /^#?(\d+)$/.exec(keyword)?.[1];
  const hasSameNumber = ({ number }: Issue) => String(number) === numberKeyword;

  const issueItems = (issues ?? [])
    .filter((issue) => hasSameNumber(issue) || isMatched(issue.title))
    .sort((a, b) => Number(hasSameNumber(b)) - Number(hasSameNumber(a)) || b.number - a.number)
    .flatMap((issue) => {
      const project = findProject(issue.projectId);
      return project === undefined ? [] : [{ issue, project }];
    })
    .slice(0, ISSUE_RESULT_LIMIT)
    .flatMap(({ issue, project }): PaletteItem[] => [
      { id: `issue:${issue.id}`, group: '이슈', kind: 'issue', issue, project },
      ...(isIssueClosed(issue)
        ? []
        : ISSUE_STATUSES.filter((status) => status !== issue.status).map((status): PaletteItem => ({
            id: `status:${issue.id}:${status}`,
            group: '동작',
            kind: 'status',
            issue,
            status,
          }))),
    ]);

  const milestoneItems = milestones
    .filter(({ title }) => isMatched(title))
    .sort(
      (a, b) =>
        Number(isMilestoneClosed(a)) - Number(isMilestoneClosed(b)) ||
        a.title.localeCompare(b.title),
    )
    .flatMap((milestone): PaletteItem[] => {
      const project = findProject(milestone.projectId);
      if (project === undefined) return [];

      const openIssueCount =
        issues?.filter((issue) => issue.milestoneId === milestone.id && !isIssueClosed(issue))
          .length ?? null;
      return [
        {
          id: `milestone:${milestone.id}`,
          group: '마일스톤',
          kind: 'milestone',
          milestone,
          project,
          openIssueCount,
        },
      ];
    });

  return [...issueItems, ...milestoneItems, ...actionItems, ...navigateItems];
}
