import { ISSUE_STATUSES } from '@lokibench/shared/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import type { MilestoneKey } from '@/entities/milestone/model/types';
import { buildBoardLanes } from '@/pages/project/model/build-board-lanes';
import {
  readCollapsedLanes,
  readExpandLane,
  writeCollapsedLanes,
} from '@/pages/project/model/lane-collapse';
import { Button } from '@/shared/ui/Button';
import { PageNotice } from '@/shared/ui/PageNotice';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';

import { BoardColumn } from './BoardColumn';
import { BoardDnd } from './BoardDnd';
import { BoardEmpty } from './BoardEmpty';
import { BoardLane } from './BoardLane';
import { type IssueFormTarget, ProjectIssueDialog } from './ProjectIssueDialog';

interface ProjectBoardProps {
  projectId: number;
}

/**
 * 프로젝트의 열린 마일스톤 레인을 상태 4열 보드로 그린다.
 *
 * - 카드를 끌어 다른 열이나 레인으로 옮긴다
 * - 다른 화면이 주소 이동에 펼칠 레인을 실어 보내면 그 레인을 펼쳐서 연다
 * - 접힘은 보드와 테이블이 같은 저장 값을 쓰고, 처음 그릴 때만 읽으므로 프로젝트가 바뀌면 새로 그려야 한다 (부르는 쪽이 key로 줌)
 * - 이슈나 마일스톤 목록을 받는 동안은 회색 막대, 받지 못하면 다시 시도 안내를 보인다
 *
 * @param props.projectId 보드를 그릴 프로젝트 id
 */
export function ProjectBoard({ projectId }: ProjectBoardProps) {
  const issuesQuery = useQuery(issueQueries.list(projectId));
  const milestonesQuery = useQuery(milestoneQueries.list(projectId));
  const location = useLocation();
  const navigate = useNavigate();
  const expandLane = readExpandLane(location.state);

  const [collapsedLanes, setCollapsedLanes] = useState(() => readCollapsedLanes(projectId));

  // 다른 화면이 고른 레인은 펼침 (이미 그려진 보드에 온 요청도 주소 이동마다 한 번씩)
  const [handledLocationKey, setHandledLocationKey] = useState<string | null>(null);
  if (expandLane !== null && handledLocationKey !== location.key) {
    setHandledLocationKey(location.key);
    if (collapsedLanes.has(expandLane)) {
      const next = new Set(collapsedLanes);
      next.delete(expandLane);
      setCollapsedLanes(next);
    }
  }

  const [issueFormTarget, setIssueFormTarget] = useState<IssueFormTarget | null>(null);
  const openIssue = (issueId: number) => setIssueFormTarget({ kind: 'edit', issueId });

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

  // 펼친 상태를 기억하고, 뒤로 가기나 새로고침 때 다시 펼치지 않도록 주소에 실린 요청을 지움
  useEffect(() => {
    if (expandLane === null) return;
    writeCollapsedLanes({ projectId, lanes: collapsedLanes });
    void navigate(location.pathname, { replace: true, state: null });
  }, [expandLane, projectId, collapsedLanes, navigate, location.pathname]);

  // 받은 목록이 있으면 다시 받기에 실패해도 화면을 그대로 둠
  const isUnavailable = [issuesQuery, milestonesQuery].some(
    (query) => query.data === undefined && query.isError,
  );
  if (isUnavailable) {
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

  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  if (issues === undefined || milestones === undefined) {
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

  const lanes = buildBoardLanes({
    milestones,
    issues,
    shouldIncludeClosed: false,
  });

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

      <ProjectIssueDialog
        projectId={projectId}
        target={issueFormTarget}
        onClose={() => setIssueFormTarget(null)}
      />
    </div>
  );
}
