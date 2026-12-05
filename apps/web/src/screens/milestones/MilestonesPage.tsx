import type { Project } from '@lokibench/shared/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { PageNotice } from '@/components/PageNotice';
import { TopBar } from '@/components/TopBar';
import { issueQueries } from '@/domains/issues/api/query-options';
import { MilestoneList, MilestonesSkeleton } from '@/domains/milestones/components/MilestoneList';
import { MilestoneToolbarActions } from '@/domains/milestones/components/MilestoneToolbarActions';
import type { MilestoneFilter } from '@/domains/milestones/milestone.types';
import { ProjectSelect } from '@/domains/projects/components/ProjectSelect';
import { projectQueries } from '@/domains/projects/query-options';

interface ProjectMilestonesProps {
  projects: Project[];
  project: Project;
  filter: MilestoneFilter;
  onProjectChange: (projectId: number) => void;
  onFilterChange: (filter: MilestoneFilter) => void;
}

/**
 * 고른 프로젝트의 툴바와 마일스톤 목록을 배치한다.
 *
 * - 툴바는 왼쪽에 프로젝트 선택, 오른쪽에 필터와 "새 마일스톤"이다
 * - 진행을 셀 이슈 목록은 여기서 받아 목록에 넘긴다 (프로젝트가 정해진 뒤에 받으려고 따로 둠)
 * - 프로젝트를 바꾸는 동안 남아 있는 이전 프로젝트의 이슈는 넘기지 않는다
 */
function ProjectMilestones({
  projects,
  project,
  filter,
  onProjectChange,
  onFilterChange,
}: ProjectMilestonesProps) {
  const {
    data: issues,
    isPlaceholderData,
    refetch: refetchIssues,
  } = useQuery({
    ...issueQueries.list(project.id),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-2.5 px-7 pt-2.5 pb-10">
      <div className="flex items-center gap-3">
        <div className="w-50">
          <ProjectSelect
            projects={projects}
            selectedProjectId={project.id}
            onChange={onProjectChange}
          />
        </div>
        <MilestoneToolbarActions
          projectId={project.id}
          filter={filter}
          onFilterChange={onFilterChange}
        />
      </div>
      <MilestoneList
        project={project}
        filter={filter}
        issues={isPlaceholderData ? undefined : issues}
        onIssuesStale={() => refetchIssues()}
      />
    </div>
  );
}

/**
 * 한 프로젝트의 마일스톤을 열림과 닫힘으로 걸러 보는 마일스톤 관리 화면을 그린다.
 *
 * - 프로젝트는 주소의 `project`로 고르고, 없거나 없는 프로젝트면 기록 없이 첫 프로젝트로 바꾼다
 * - 필터는 주소의 `state`(open, closed)이고 전체는 적지 않는다
 * - 프로젝트를 바꿔도 필터는 그대로 둔다
 */
export function MilestonesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: projects, isError, isFetching, refetch } = useQuery(projectQueries.list());

  if (projects === undefined && isError) {
    return (
      <>
        <TopBar title="마일스톤 관리" />
        <PageNotice
          title="프로젝트를 불러오지 못했습니다"
          description="잠시 후 다시 시도해 주세요."
          action={
            <Button
              variant="primary"
              disabled={isFetching}
              onClick={() => refetch()}
            >
              다시 시도
            </Button>
          }
        />
      </>
    );
  }

  if (projects === undefined) {
    return (
      <>
        <TopBar title="마일스톤 관리" />
        <div className="px-7 pt-2.5">
          <MilestonesSkeleton />
        </div>
      </>
    );
  }

  // 마일스톤을 둘 프로젝트가 없음
  if (projects.length === 0) {
    return (
      <>
        <TopBar title="마일스톤 관리" />
        <PageNotice
          title="프로젝트가 없습니다"
          description="먼저 프로젝트 관리에서 프로젝트를 추가해 주세요."
          action={
            <Button
              asChild
              variant="primary"
            >
              <Link to="/projects-admin">프로젝트 관리로 이동</Link>
            </Button>
          }
        />
      </>
    );
  }

  const firstProject = projects[0];
  const project = projects.find(({ id }) => String(id) === searchParams.get('project'));

  // 주소의 프로젝트가 없거나 틀리면 기록을 남기지 않고 첫 프로젝트로 바꿈
  if (project === undefined) {
    const next = new URLSearchParams(searchParams);
    next.set('project', String(firstProject.id));
    return (
      <Navigate
        replace
        to={{ search: `?${next.toString()}` }}
      />
    );
  }

  // 프로젝트만 바꾸고 필터는 그대로 둠
  const handleProjectChange = (projectId: number) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('project', String(projectId));
      return next;
    });
  };

  // 전체는 주소에 적지 않음
  const handleFilterChange = (filter: MilestoneFilter) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (filter === 'all') next.delete('state');
      else next.set('state', filter);
      return next;
    });
  };

  // 주소의 필터 (open, closed가 아니면 전체)
  const stateParam = searchParams.get('state');
  const isOpenOrClosed = stateParam === 'open' || stateParam === 'closed';
  const filter: MilestoneFilter = isOpenOrClosed ? stateParam : 'all';

  return (
    <>
      <TopBar title="마일스톤 관리" />
      <ProjectMilestones
        projects={projects}
        project={project}
        filter={filter}
        onProjectChange={handleProjectChange}
        onFilterChange={handleFilterChange}
      />
    </>
  );
}
