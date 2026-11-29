import type { Issue, Project } from '@lokibench/shared/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { Button } from '@/components/Button';
import { PageNotice } from '@/components/PageNotice';
import { Skeleton, SkeletonBar } from '@/components/Skeleton';
import type { MilestoneFilter } from '@/domains/milestones/milestone.types';
import { milestoneQueries } from '@/domains/milestones/query-options';
import { summarizeMilestoneIssues } from '@/domains/milestones/utils/summarize-milestone-issues';

import { MilestoneTable } from './MilestoneTable';

// 거른 결과가 없을 때 표 안에 보일 문구 (전체는 마일스톤이 있으면 비지 않음)
const EMPTY_FILTER_LABEL: Record<MilestoneFilter, string> = {
  all: '마일스톤 없음',
  open: '열린 마일스톤 없음',
  closed: '닫힌 마일스톤 없음',
};

interface MilestoneListProps {
  project: Project;
  filter: MilestoneFilter;
  issues: Issue[] | undefined;
}

/**
 * 마일스톤 목록을 받는 동안 표 자리에 깜빡이는 줄을 그린다.
 */
export function MilestonesSkeleton() {
  return (
    <Skeleton
      label="마일스톤 목록 불러오는 중"
      className="flex flex-col gap-3"
    >
      <SkeletonBar className="h-4 w-56" />
      <SkeletonBar className="h-4 w-40" />
    </Skeleton>
  );
}

/**
 * 한 프로젝트의 마일스톤을 필터로 걸러 표로 그린다.
 *
 * - 받지 못하면 다시 시도 안내, 처음 받는 중이면 깜빡이는 줄이다
 * - 마일스톤이 없으면 표 대신 안내를 보인다
 * - 이슈 목록이 없으면 진행 칸을 비운다
 *
 * @param props.project 마일스톤을 볼 프로젝트
 * @param props.filter 지금 고른 필터
 * @param props.issues 진행을 셀 프로젝트의 이슈 (받지 못했으면 없음)
 */
export function MilestoneList({ project, filter, issues }: MilestoneListProps) {
  const {
    data: milestones,
    isError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useQuery({ ...milestoneQueries.list(project.id), placeholderData: keepPreviousData });

  // 받지 못했으면 다시 시도 안내
  if (milestones === undefined && isError) {
    return (
      <PageNotice
        title="마일스톤을 불러오지 못했습니다"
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

  // 받는 중
  if (milestones === undefined) return <MilestonesSkeleton />;

  // 이전 프로젝트의 빈 목록이면 새 프로젝트에 없다고 단정하지 않고 받는 중으로 보임
  if (isPlaceholderData && milestones.length === 0) return <MilestonesSkeleton />;

  // 마일스톤이 하나도 없으면 안내 (만들기는 툴바 버튼)
  if (milestones.length === 0) {
    return (
      <div className="border-border bg-surface text-muted-fg rounded-lg border border-dashed px-9 py-14 text-center text-xs">
        <b className="text-fg mb-2 block text-[13px]">{project.name}에 마일스톤이 없습니다</b>
        기획서 1건, 버그 수정 같은 작업 묶음을 마일스톤으로 만듭니다.
      </div>
    );
  }

  // 필터에 맞는 마일스톤만 남김 (순서는 서버가 준 그대로)
  const filteredMilestones = milestones.filter((milestone) => {
    const isClosed = milestone.closedAt !== null;
    if (filter === 'open') return !isClosed;
    if (filter === 'closed') return isClosed;
    return true;
  });

  // 프로젝트를 바꾸는 중에는 마일스톤과 이슈 중 한쪽만 새 프로젝트 것일 수 있음
  const shownProjectId = milestones[0].projectId;
  const hasShownProjectIssues =
    issues !== undefined && issues.every((issue) => issue.projectId === shownProjectId);

  // 보이는 마일스톤과 같은 프로젝트의 이슈가 있을 때만 진행을 셈
  const getProgress = (milestoneId: number) => {
    if (!hasShownProjectIssues) return undefined;
    return summarizeMilestoneIssues({ issues, milestoneId });
  };

  return (
    <MilestoneTable
      milestones={filteredMilestones}
      getProgress={getProgress}
      emptyLabel={EMPTY_FILTER_LABEL[filter]}
    />
  );
}
