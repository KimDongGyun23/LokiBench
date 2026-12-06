import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';
import { MilestoneDetailEditor } from '@/pages/milestone-detail/ui/MilestoneDetailEditor';
import { MilestoneDetailView } from '@/pages/milestone-detail/ui/MilestoneDetailView';
import { ApiError } from '@/shared/api/api-client';
import { parseUrlId } from '@/shared/lib/parse-url-id';
import { Button } from '@/shared/ui/Button';
import { PageNotice } from '@/shared/ui/PageNotice';
import { notify } from '@/shared/ui/toast/notify';
import { TopBar, TopBarSkeleton } from '@/shared/ui/TopBar';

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
 * - [수정]을 누르면 본문이 수정으로 바뀌고, 저장하거나 취소하면 보기로 돌아온다 (수정 중이던 값은 버림)
 * - 편집 중 주소의 마일스톤이 바뀌면 새 마일스톤은 보기로 연다 (이전 값이 다른 마일스톤에 저장되지 않게)
 */
export function MilestoneDetailPage() {
  const { milestoneId: milestoneIdParam } = useParams();
  const milestoneId = parseUrlId(milestoneIdParam);
  const navigate = useNavigate();
  const hasLeftRef = useRef(false);

  // 고치는 중인 마일스톤 id (주소의 마일스톤이 바뀌면 그 마일스톤은 보기로 염)
  const [editingId, setEditingId] = useState<number>();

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

  const { id, projectId, title } = milestone;
  const isEditing = editingId === id;
  const project = projects?.find(({ id }) => id === projectId);
  const milestonesPath = `/milestones?project=${projectId}`;

  // 지운 마일스톤의 화면을 떠나 그 프로젝트의 마일스톤 관리로 감 (뒤로 가도 돌아오지 않게 기록을 바꿈)
  const handleDeleted = () => {
    void navigate(milestonesPath, { replace: true });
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
      {isEditing ? (
        <MilestoneDetailEditor
          milestone={milestone}
          project={project}
          issues={issues}
          onEditEnd={() => setEditingId(undefined)}
        />
      ) : (
        <MilestoneDetailView
          milestone={milestone}
          project={project}
          issues={issues}
          onEdit={() => setEditingId(id)}
          onIssuesStale={() => refetchIssues()}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}
