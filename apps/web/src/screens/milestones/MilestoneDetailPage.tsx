import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { Button } from '@/components/Button';
import { PageNotice } from '@/components/PageNotice';
import { notify } from '@/components/toast/notify';
import { TopBar, TopBarSkeleton } from '@/components/TopBar';
import { issueQueries } from '@/domains/issues/api/query-options';
import { milestoneQueries } from '@/domains/milestones/query-options';
import { projectQueries } from '@/domains/projects/query-options';
import { ApiError } from '@/lib/api-client';
import { formatMonthDay, toDateOnly } from '@/lib/date-format';
import { parseUrlId } from '@/lib/parse-url-id';

import { MilestoneOverview } from './MilestoneOverview';
import { MilestoneSidePanel } from './MilestoneSidePanel';

// 상세 조회가 실패했을 때 다시 시도하는 최대 횟수 (없는 마일스톤은 다시 시도하지 않음)
const DETAIL_MAX_RETRY_COUNT = 3;

/**
 * 조회 실패가 없는 마일스톤이라는 거부인지 판단한다.
 *
 * @param error 조회가 던진 오류 (없으면 null)
 * @returns 없는 마일스톤인지
 */
function isMilestoneNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.code === 'MILESTONE_NOT_FOUND';
}

/**
 * 주소의 마일스톤 id에 해당하는 마일스톤 상세 화면을 그린다.
 *
 * - 없는 마일스톤이면 기록 없이 마일스톤 관리로 보내고 빨간 토스트로 알린다
 * - 지우면 그 프로젝트의 마일스톤 관리로 간다
 */
export function MilestoneDetailPage() {
  const milestoneId = parseUrlId(useParams().milestoneId);
  const navigate = useNavigate();
  const hasLeftRef = useRef(false);

  const {
    data: milestone,
    error,
    isFetching,
    refetch,
  } = useQuery({
    ...milestoneQueries.detail(milestoneId ?? 0),
    enabled: milestoneId !== undefined,
    // 없는 마일스톤은 다시 받아도 없으므로 바로 마일스톤 관리로 보냄
    retry: (failureCount, retryError) =>
      !isMilestoneNotFound(retryError) && failureCount < DETAIL_MAX_RETRY_COUNT,
  });
  const { data: projects } = useQuery(projectQueries.list());
  const { data: issues, refetch: refetchIssues } = useQuery({
    ...issueQueries.list(milestone?.projectId ?? 0),
    enabled: milestone !== undefined,
  });

  const isNotFound = milestoneId === undefined || isMilestoneNotFound(error);

  // 없는 마일스톤이면 한 번만 알리고 마일스톤 관리로 보냄 (개발 모드의 effect 두 번 실행에도 한 번)
  useEffect(
    function leaveMissingMilestone() {
      if (!isNotFound || hasLeftRef.current) return;

      hasLeftRef.current = true;
      notify.error('마일스톤을 찾을 수 없습니다. 마일스톤 관리로 이동합니다.');
      void navigate('/milestones', { replace: true });
    },
    [isNotFound, navigate],
  );

  if (isNotFound) return null;

  if (milestone === undefined && error !== null) {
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

  if (milestone === undefined) return <TopBarSkeleton label="마일스톤 불러오는 중" />;

  const { projectId, title, closedAt } = milestone;
  const project = projects?.find(({ id }) => id === projectId);
  const milestonesPath = `/milestones?project=${projectId}`;
  const closedLabel =
    closedAt === null
      ? undefined
      : formatMonthDay({ date: toDateOnly(new Date(closedAt)), today: new Date() });

  // 지운 마일스톤의 화면을 떠나 그 프로젝트의 마일스톤 관리로 감
  const handleDeleted = () => {
    void navigate(milestonesPath);
  };

  return (
    <>
      <TopBar
        title={title}
        leading={
          <Link
            to={milestonesPath}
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
      <div className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-8 px-7 pt-2.5 pb-10">
        <div className="flex flex-col gap-5">
          {/* 닫힌 마일스톤은 머리 아래 회색 배너 */}
          {closedAt !== null && (
            <p className="bg-muted text-muted-fg rounded-lg px-3.5 py-2.5 text-xs">
              닫힌 마일스톤입니다 ({closedLabel} 닫음)
            </p>
          )}
          <MilestoneOverview milestone={milestone} />
        </div>

        <MilestoneSidePanel
          milestone={milestone}
          project={project}
          issues={issues}
          onIssuesStale={() => refetchIssues()}
          onDeleted={handleDeleted}
        />
      </div>
    </>
  );
}
