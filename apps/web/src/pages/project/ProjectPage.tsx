import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';

import { projectQueries } from '@/entities/project/api/query-options';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import { parseUrlId } from '@/shared/lib/parse-url-id';
import { Button } from '@/shared/ui/Button';
import { PageNotice } from '@/shared/ui/PageNotice';
import { TopBar, TopBarSkeleton } from '@/shared/ui/TopBar';

import { ProjectBoard } from './ui/ProjectBoard';
import { ProjectTable } from './ui/ProjectTable';
import { ProjectToolbar, type ProjectView } from './ui/ProjectToolbar';

interface ProjectPageProps {
  view: ProjectView;
}

/**
 * 주소의 프로젝트 id에 해당하는 프로젝트를 보드나 테이블로 그린다.
 *
 * - 목록에 없거나 양의 정수 표기가 아닌 id면 존재하지 않는 프로젝트라는 안내와 대시보드로 가는 버튼을 보인다
 * - 목록을 받는 동안은 제목 자리에 깜빡이는 줄을 보이고, 받지 못하면 실패 문구를 보인다
 *
 * @param props.view 그릴 보기 (주소마다 정해짐)
 */
export function ProjectPage({ view }: ProjectPageProps) {
  const { projectId: projectIdParam } = useParams();
  const projectId = parseUrlId(projectIdParam);
  const { data: projects, isError, isFetching, refetch } = useQuery(projectQueries.list());

  // 받은 목록이 있으면 다시 받기에 실패해도 화면을 그대로 둠
  if (projects === undefined && isError) {
    return (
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
    );
  }
  if (projects === undefined) return <TopBarSkeleton label="프로젝트 불러오는 중" />;

  const project = projects.find((candidate) => candidate.id === projectId);
  if (project === undefined) {
    return (
      <PageNotice
        title="존재하지 않는 프로젝트"
        description="주소가 잘못되었거나 삭제된 프로젝트입니다."
        action={
          <Button
            asChild
            variant="primary"
          >
            <Link to="/dashboard">대시보드로 이동</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <TopBar
        title={project.name}
        leading={
          <ProjectColorDot
            color={project.color}
            className="size-2.5"
          />
        }
      />
      <ProjectToolbar
        projectId={project.id}
        view={view}
      />
      {view === 'board' ? (
        <ProjectBoard
          key={project.id}
          projectId={project.id}
        />
      ) : (
        <ProjectTable
          key={project.id}
          projectId={project.id}
        />
      )}
    </>
  );
}
