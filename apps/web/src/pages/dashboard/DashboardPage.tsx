import { isIssueClosed } from '@lokibench/shared/domain';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { buildMilestoneProgressRows } from '@/pages/dashboard/model/build-milestone-progress-rows';
import { countDueThisWeek } from '@/pages/dashboard/model/count-due-this-week';
import type { OpenIssueRow, OpenIssueSort } from '@/pages/dashboard/model/open-issue-sort';
import {
  readOpenIssueSort,
  writeOpenIssueSort,
} from '@/pages/dashboard/model/open-issue-sort-storage';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PageNotice } from '@/shared/ui/PageNotice';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';
import { StatCard } from '@/shared/ui/StatCard';
import { TopBar } from '@/shared/ui/TopBar';

import { MilestoneProgressCard } from './ui/MilestoneProgressCard';
import { OpenIssueTable } from './ui/OpenIssueTable';
import { TrendSection } from './ui/TrendSection';

interface DashboardSectionProps {
  title: string;
  hint?: string;
  children: ReactNode;
}

/**
 * 같은 모양의 제목을 단 대시보드 섹션 하나를 그린다.
 */
function DashboardSection({ title, hint, children }: DashboardSectionProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3"
    >
      <h2 className="flex items-baseline gap-2">
        <span
          id={titleId}
          className="text-[15px] font-semibold"
        >
          {title}
        </span>
        {hint && <span className="text-muted-fg text-xs">{hint}</span>}
      </h2>
      {children}
    </section>
  );
}

/**
 * 모든 프로젝트의 지금 상태, 최근 12주 추이, 열린 이슈 표를 한 화면에 그린다.
 *
 * - 숫자와 표는 받은 이슈, 마일스톤 목록으로 화면이 계산하고, 추이만 서버가 계산한 값을 받는다
 * - 넷 중 하나라도 받지 못하면 일부만 그리지 않고 화면 전체에 다시 시도 안내를 보인다
 * - 행을 눌러 연 이슈 창에서 저장하면 이슈 조회가 다시 받아져 숫자, 표, 추이가 함께 바뀐다
 */
export function DashboardPage() {
  const issuesQuery = useQuery(issueQueries.listAll());
  const milestonesQuery = useQuery(milestoneQueries.listAll());
  const projectsQuery = useQuery(projectQueries.list());
  const trendsQuery = useQuery(issueQueries.trends());
  const queries = [issuesQuery, milestonesQuery, projectsQuery, trendsQuery];
  const [openIssueSort, setOpenIssueSort] = useState(readOpenIssueSort);
  const [editingIssueId, setEditingIssueId] = useState<number | null>(null);

  // 표 정렬을 바꾸고 기억함
  const changeOpenIssueSort = (sort: OpenIssueSort) => {
    setOpenIssueSort(sort);
    writeOpenIssueSort(sort);
  };

  // 받지 못한 목록만 다시 받음
  const retry = () => {
    for (const query of queries) {
      if (query.isError) void query.refetch();
    }
  };

  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  const { data: projects } = projectsQuery;

  let content: ReactNode;
  // 받은 목록이 있으면 다시 받기에 실패해도 화면을 그대로 둠
  if (queries.some((query) => query.data === undefined && query.isError)) {
    content = (
      <PageNotice
        title="대시보드를 불러오지 못했습니다"
        description="잠시 후 다시 시도해 주세요."
        action={
          <Button
            variant="primary"
            disabled={queries.some((query) => query.isFetching)}
            onClick={retry}
          >
            다시 시도
          </Button>
        }
      />
    );
  } else if (
    issues === undefined ||
    milestones === undefined ||
    projects === undefined ||
    trendsQuery.data === undefined
  ) {
    content = (
      <Skeleton
        label="대시보드 불러오는 중"
        className="flex flex-col gap-9 px-7 pt-2.5"
      >
        <SkeletonBar className="h-48 rounded-xl" />
        <SkeletonBar className="h-48 rounded-xl" />
        <SkeletonBar className="h-32 rounded-xl" />
      </Skeleton>
    );
  } else {
    const openIssues = issues.filter((issue) => !isIssueClosed(issue));
    const openIssueRows = openIssues.flatMap((issue): OpenIssueRow[] => {
      const project = projects.find(({ id }) => id === issue.projectId);
      if (project === undefined) return [];
      const milestone = milestones.find(({ id }) => id === issue.milestoneId) ?? null;
      return [{ issue, project, milestone }];
    });
    const progressRows = buildMilestoneProgressRows({ milestones, issues, projects });

    content = (
      <div className="flex flex-col gap-9 px-7 pt-1 pb-10">
        <DashboardSection title="현황">
          <div className="grid grid-cols-3 gap-2.5">
            <StatCard
              label="열린 이슈"
              value={String(openIssues.length)}
            />
            <StatCard
              label="열린 마일스톤"
              value={String(progressRows.length)}
            />
            <StatCard
              label="이번 주 마감"
              value={String(countDueThisWeek({ issues, today: new Date() }))}
            />
          </div>
          <MilestoneProgressCard rows={progressRows} />
        </DashboardSection>

        <DashboardSection
          title="추이"
          hint="최근 12주"
        >
          <TrendSection trends={trendsQuery.data} />
        </DashboardSection>

        <DashboardSection title="열린 이슈">
          <OpenIssueTable
            rows={openIssueRows}
            sort={openIssueSort}
            onSortChange={changeOpenIssueSort}
            onOpenIssue={setEditingIssueId}
          />
        </DashboardSection>
      </div>
    );
  }

  return (
    <>
      <TopBar title="대시보드" />
      {content}
      <FormDialog
        open={editingIssueId !== null}
        onClose={() => setEditingIssueId(null)}
      >
        {editingIssueId !== null && (
          <EditIssueForm
            issueId={editingIssueId}
            onClose={() => setEditingIssueId(null)}
          />
        )}
      </FormDialog>
    </>
  );
}
