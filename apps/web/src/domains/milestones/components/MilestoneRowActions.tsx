import type { Milestone } from '@lokibench/shared/contracts';

import { Button } from '@/components/Button';
import { Tooltip } from '@/components/Tooltip';
import { useCloseMilestone } from '@/domains/milestones/hooks/useCloseMilestone';
import { useDeleteMilestone } from '@/domains/milestones/hooks/useDeleteMilestone';
import { useReopenMilestone } from '@/domains/milestones/hooks/useReopenMilestone';

interface MilestoneRowActionsProps {
  milestone: Milestone;
  openIssueNumbers: number[];
  issueCount: number;
  onIssuesStale: () => void;
}

/**
 * 마일스톤 관리 표의 동작 칸을 그린다. 열린 행은 닫기와 삭제, 닫힌 행은 재오픈과 삭제다.
 *
 * - 흐린 버튼도 눌러서 거부 안내를 볼 수 있도록 disabled 대신 aria-disabled를 쓴다
 * - 요청 중인 버튼은 막아서 같은 요청이 두 번 가지 않는다 (두 번째 삭제는 없는 마일스톤으로 실패함)
 *
 * @param props.milestone 동작할 마일스톤
 * @param props.openIssueNumbers 열린 이슈 번호 오름차순 (이슈를 모르면 빈 배열)
 * @param props.issueCount 끝난 것까지 든 이슈 수 (이슈를 모르면 0)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 */
export function MilestoneRowActions({
  milestone,
  openIssueNumbers,
  issueCount,
  onIssuesStale,
}: MilestoneRowActionsProps) {
  const isClosed = milestone.closedAt !== null;
  const {
    canClose,
    close,
    isPending: isClosePending,
  } = useCloseMilestone({ milestone, openIssueNumbers, onIssuesStale });
  const { reopen, isPending: isReopenPending } = useReopenMilestone({ milestone });
  const {
    canDelete,
    remove,
    isPending: isRemovePending,
  } = useDeleteMilestone({ milestone, issueCount, onIssuesStale });

  return (
    <div className="flex justify-center gap-1">
      {/* 닫힌 행은 재오픈 */}
      {isClosed && (
        <Button
          size="sm"
          disabled={isReopenPending}
          className="w-14"
          onClick={reopen}
        >
          재오픈
        </Button>
      )}

      {/* 열린 이슈가 있으면 흐리고 툴팁 */}
      {!isClosed && (
        <Tooltip content={canClose ? undefined : `열린 이슈 ${openIssueNumbers.length}개`}>
          <Button
            size="sm"
            aria-disabled={canClose ? undefined : true}
            disabled={isClosePending}
            onClick={close}
            className="aria-disabled:text-faint aria-disabled:border-muted w-14"
          >
            닫기
          </Button>
        </Tooltip>
      )}

      {/* 빨간 글자, 이슈가 있으면 흐리고 툴팁 */}
      <Tooltip content={canDelete ? undefined : `이슈 ${issueCount}개가 있어 삭제할 수 없습니다`}>
        <Button
          size="sm"
          aria-disabled={canDelete ? undefined : true}
          disabled={isRemovePending}
          onClick={remove}
          className="text-coral aria-disabled:border-muted aria-disabled:opacity-50"
        >
          삭제
        </Button>
      </Tooltip>
    </div>
  );
}
