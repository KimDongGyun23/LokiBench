import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router';

import { projectQueries } from '@/entities/project/api/query-options';
import { NewMilestoneForm } from '@/pages/new-milestone/ui/NewMilestoneForm';
import { Button } from '@/shared/ui/Button';
import { PageNotice } from '@/shared/ui/PageNotice';
import { TopBar } from '@/shared/ui/TopBar';

/**
 * 고른 프로젝트에 새 마일스톤을 만드는 마일스톤 생성 화면을 그린다.
 *
 * - 프로젝트는 주소의 `project`로 고르고, 없거나 없는 프로젝트면 기록 없이 첫 프로젝트로 바꾼다
 * - 프로젝트를 바꾸면 기록 없이 주소만 바꾸고 쓴 내용은 그대로 둔다
 */
export function NewMilestonePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: projects, isError, isFetching, refetch } = useQuery(projectQueries.list());

  if (projects === undefined && isError) {
    return (
      <>
        <TopBar title="새 마일스톤" />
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

  if (projects === undefined) return <TopBar title="새 마일스톤" />;

  // 마일스톤을 둘 프로젝트가 없음
  if (projects.length === 0) {
    return (
      <>
        <TopBar title="새 마일스톤" />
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

  const project = projects.find(({ id }) => String(id) === searchParams.get('project'));

  // 주소의 프로젝트가 없거나 틀리면 기록을 남기지 않고 첫 프로젝트로 바꿈
  if (project === undefined) {
    return (
      <Navigate
        replace
        to={{ search: `?project=${projects[0].id}` }}
      />
    );
  }

  return (
    <>
      <TopBar
        title="새 마일스톤"
        leading={
          <Link
            to={`/milestones?project=${project.id}`}
            className="text-muted-fg hover:text-fg flex shrink-0 items-center gap-1 font-medium"
          >
            마일스톤 관리
            <ChevronRight
              aria-hidden
              className="size-5"
            />
          </Link>
        }
      />
      <NewMilestoneForm
        projects={projects}
        project={project}
        onProjectChange={(projectId) =>
          setSearchParams({ project: String(projectId) }, { replace: true })
        }
      />
    </>
  );
}
