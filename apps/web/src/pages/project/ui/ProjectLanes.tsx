import { ISSUE_STATUSES } from '@lokibench/shared/values';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { NewIssueForm } from '@/features/create-issue/ui/NewIssueForm';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { buildBoardLanes, type LaneKey } from '@/pages/project/model/board-lanes';
import { readCollapsedLanes, writeCollapsedLanes } from '@/pages/project/model/lane-collapse';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PageNotice } from '@/shared/ui/PageNotice';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';

import { BoardColumn } from './BoardColumn';
import { BoardDnd } from './BoardDnd';
import { BoardEmpty } from './BoardEmpty';
import { BoardLane } from './BoardLane';

// 이슈 폼에 넘길 값 (새 이슈면 마일스톤, 수정이면 이슈 id)
type IssueFormTarget =
  { kind: 'new'; milestoneId: number | null } | { kind: 'edit'; issueId: number };

interface ProjectLanesProps {
  projectId: number;
}

/**
 * 프로젝트의 마일스톤 레인 보드를 그린다.
 *
 * - 접힘은 프로젝트별로 기억하므로 프로젝트가 바뀌면 새로 그려야 한다 (부르는 쪽이 key로 줌)
 * - 이슈나 마일스톤 목록을 받는 동안은 회색 막대, 받지 못하면 다시 시도 안내를 보인다
 *
 * @param props.projectId 보드를 그릴 프로젝트 id
 */
export function ProjectLanes({ projectId }: ProjectLanesProps) {
  const issuesQuery = useQuery(issueQueries.list(projectId));
  const milestonesQuery = useQuery(milestoneQueries.list(projectId));
  const [collapsedLanes, setCollapsedLanes] = useState(() => readCollapsedLanes(projectId));
  const [issueFormTarget, setIssueFormTarget] = useState<IssueFormTarget | null>(null);
  const closeIssueForm = () => setIssueFormTarget(null);

  // 레인 하나를 접거나 펴고 그 상태를 기억함
  const toggleLane = (key: LaneKey) => {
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

  if (issuesQuery.isError || milestonesQuery.isError) {
    return (
      <PageNotice
        title="보드를 불러오지 못했습니다"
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

  if (issuesQuery.isPending || milestonesQuery.isPending) {
    return (
      <Skeleton
        label="보드 불러오는 중"
        className="flex flex-col gap-3 px-7 pt-2.5"
      >
        <SkeletonBar className="h-24 rounded-lg" />
        <SkeletonBar className="h-24 rounded-lg" />
      </Skeleton>
    );
  }

  const lanes = buildBoardLanes({ milestones: milestonesQuery.data, issues: issuesQuery.data });
  const openIssue = (issueId: number) => setIssueFormTarget({ kind: 'edit', issueId });

  return (
    <div className="flex flex-col gap-3 px-7 pt-2.5 pb-10">
      {lanes.length === 0 && <BoardEmpty projectId={projectId} />}
      <BoardDnd>
        {lanes.map((lane) => {
          const milestoneId = lane.milestone?.id ?? null;

          return (
            <BoardLane
              key={lane.key}
              lane={lane}
              isCollapsed={collapsedLanes.has(lane.key)}
              onToggle={() => toggleLane(lane.key)}
              onAddIssue={() => setIssueFormTarget({ kind: 'new', milestoneId })}
            >
              <div className="bg-lane border-border grid grid-cols-4 gap-2 border-t p-2.5">
                {ISSUE_STATUSES.map((status) => (
                  <BoardColumn
                    key={status}
                    milestoneId={milestoneId}
                    status={status}
                    issues={lane.columns[status]}
                    isEmptyLane={lane.totalCount === 0}
                    onOpenIssue={openIssue}
                  />
                ))}
              </div>
            </BoardLane>
          );
        })}
      </BoardDnd>

      <FormDialog
        open={issueFormTarget !== null}
        onClose={closeIssueForm}
      >
        {issueFormTarget?.kind === 'new' && (
          <NewIssueForm
            projectId={projectId}
            milestoneId={issueFormTarget.milestoneId}
            onClose={closeIssueForm}
          />
        )}
        {issueFormTarget?.kind === 'edit' && (
          <EditIssueForm
            issueId={issueFormTarget.issueId}
            onClose={closeIssueForm}
          />
        )}
      </FormDialog>
    </div>
  );
}
