import { ISSUE_STATUSES } from '@lokibench/shared/domain';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import type { MilestoneKey } from '@/entities/milestone/model/types';
import { buildBoardLanes } from '@/pages/project/model/build-board-lanes';
import { readCollapsedLanes, writeCollapsedLanes } from '@/pages/project/model/lane-collapse';
import type { TableSort } from '@/pages/project/model/table-sort';
import { readTableSort, writeTableSort } from '@/pages/project/model/table-sort-storage';
import { Button } from '@/shared/ui/Button';
import { PageNotice } from '@/shared/ui/PageNotice';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';

import { BoardEmpty } from './BoardEmpty';
import { BoardLane } from './BoardLane';
import { IssueTable } from './IssueTable';
import { type IssueFormTarget, ProjectIssueDialog } from './ProjectIssueDialog';

interface ProjectTableProps {
  projectId: number;
}

/**
 * 프로젝트의 모든 마일스톤 레인을 레인마다 표 하나로 그린다.
 *
 * - 닫힌 마일스톤 레인까지 그린다
 * - 표 정렬은 모든 레인에 함께 적용하고 프로젝트별로 기억한다
 * - 접힘은 보드와 테이블이 같은 저장 값을 쓰고, 처음 그릴 때만 읽으므로 프로젝트가 바뀌면 새로 그려야 한다 (부르는 쪽이 key로 줌)
 * - 이슈나 마일스톤 목록을 받는 동안은 회색 막대, 받지 못하면 다시 시도 안내를 보인다
 *
 * @param props.projectId 테이블을 그릴 프로젝트 id
 */
export function ProjectTable({ projectId }: ProjectTableProps) {
  const issuesQuery = useQuery(issueQueries.list(projectId));
  const milestonesQuery = useQuery(milestoneQueries.list(projectId));
  const [collapsedLanes, setCollapsedLanes] = useState(() => readCollapsedLanes(projectId));
  const [tableSort, setTableSort] = useState(() => readTableSort(projectId));
  const [issueFormTarget, setIssueFormTarget] = useState<IssueFormTarget | null>(null);
  const openIssue = (issueId: number) => setIssueFormTarget({ kind: 'edit', issueId });

  // 모든 레인의 표 정렬을 바꾸고 기억함
  const changeTableSort = (sort: TableSort) => {
    setTableSort(sort);
    writeTableSort({ projectId, sort });
  };

  // 레인 하나를 접거나 펴고 그 상태를 기억함
  const toggleLane = (key: MilestoneKey) => {
    const next = new Set(collapsedLanes);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsedLanes(next);
    writeCollapsedLanes({ projectId, lanes: next });
  };

  // 받지 못한 목록만 다시 받음
  const retry = () => {
    if (issuesQuery.isError) void issuesQuery.refetch();
    if (milestonesQuery.isError) void milestonesQuery.refetch();
  };

  // 받은 목록이 있으면 다시 받기에 실패해도 화면을 그대로 둠
  const isUnavailable = [issuesQuery, milestonesQuery].some(
    (query) => query.data === undefined && query.isError,
  );
  if (isUnavailable) {
    return (
      <PageNotice
        title="테이블을 불러오지 못했습니다"
        description="잠시 후 다시 시도해 주세요."
        action={
          <Button
            variant="primary"
            disabled={issuesQuery.isFetching || milestonesQuery.isFetching}
            onClick={retry}
          >
            다시 시도
          </Button>
        }
      />
    );
  }

  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  if (issues === undefined || milestones === undefined) {
    return (
      <Skeleton
        label="테이블 불러오는 중"
        className="flex flex-col gap-3 px-7 pt-2.5"
      >
        <SkeletonBar className="h-24 rounded-lg" />
        <SkeletonBar className="h-24 rounded-lg" />
      </Skeleton>
    );
  }

  const lanes = buildBoardLanes({
    milestones,
    issues,
    shouldIncludeClosed: true,
  });

  return (
    <div className="flex flex-col gap-3 px-7 pt-2.5 pb-10">
      {lanes.length === 0 && <BoardEmpty projectId={projectId} />}
      {lanes.map((lane) => (
        <BoardLane
          key={lane.key}
          lane={lane}
          isCollapsed={collapsedLanes.has(lane.key)}
          onToggle={() => toggleLane(lane.key)}
          onAddIssue={() =>
            setIssueFormTarget({ kind: 'new', milestoneId: lane.milestone?.id ?? null })
          }
        >
          <IssueTable
            label={lane.milestone?.title ?? NO_MILESTONE_LABEL}
            issues={ISSUE_STATUSES.flatMap((status) => lane.columns[status])}
            sort={tableSort}
            onSortChange={changeTableSort}
            onOpenIssue={openIssue}
          />
        </BoardLane>
      ))}

      <ProjectIssueDialog
        projectId={projectId}
        target={issueFormTarget}
        onClose={() => setIssueFormTarget(null)}
      />
    </div>
  );
}
