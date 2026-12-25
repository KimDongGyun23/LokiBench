import { milestoneHasIssuesDetailsSchema } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import type { Milestone } from '@/entities/milestone/model/types';
import { ApiError } from '@/shared/api/api-client';
import { Button } from '@/shared/ui/Button';
import { notify } from '@/shared/ui/toast/notify';
import { Tooltip } from '@/shared/ui/Tooltip';

// 삭제 거부 문구에 넣을 값
interface BuildDeleteRejectedMessageParams {
  issueCount: number;
}

/**
 * 삭제 거부 토스트 문구를 만든다.
 *
 * @param params.issueCount 끝난 것까지 든 이슈 수
 * @returns 토스트 문구
 */
function buildDeleteRejectedMessage({ issueCount }: BuildDeleteRejectedMessageParams) {
  return `이슈 ${issueCount}개가 있어 삭제할 수 없습니다. 이슈의 마일스톤을 먼저 옮겨 주세요.`;
}

interface MilestoneDeleteButtonProps {
  milestone: Milestone;
  issueCount: number;
  onIssuesStale: () => void;
  onDeleted?: () => void;
}

/**
 * 마일스톤을 지우는 빨간 글자 버튼을 그린다. 관리 표와 상세 화면이 같이 쓴다.
 *
 * - 끝난 것까지 든 이슈가 있으면 흐리고 툴팁으로 개수를 보이며, 누르면 요청 없이 거부 토스트를 띄운다
 * - 흐린 버튼도 눌러서 거부 안내를 볼 수 있도록 disabled 대신 aria-disabled를 쓴다
 * - 서버가 거부하면(다른 탭이 사이에 이슈를 바꿈) 서버가 준 이슈 수로 같은 토스트를 띄우고 이슈를 다시 받게 한다
 * - 지운 마일스톤은 목록이 새로 오면 사라져서, 결과 안내는 mutate 콜백 대신 mutateAsync를 기다려 띄운다
 * - 요청 중에는 막아서 같은 요청이 두 번 가지 않는다 (두 번째 삭제는 없는 마일스톤으로 실패함)
 *
 * @param props.milestone 지울 마일스톤
 * @param props.issueCount 끝난 것까지 든 이슈 수 (이슈를 모르면 0)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @param props.onDeleted 지우고 삭제를 알린 뒤 부름 (지운 마일스톤의 화면을 떠날 때 씀)
 */
export function MilestoneDeleteButton({
  milestone,
  issueCount,
  onIssuesStale,
  onDeleted,
}: MilestoneDeleteButtonProps) {
  const { id, title } = milestone;
  const { mutateAsync: removeMilestone, isPending } = useMutation(milestoneMutations.remove());

  const canDelete = issueCount === 0;

  // 든 이슈가 없으면 지우고 결과를 알림
  const handleDelete = async () => {
    if (!canDelete) {
      const rejectedMessage = buildDeleteRejectedMessage({ issueCount });
      notify.error(rejectedMessage, { duration: 'long' });
      return;
    }

    try {
      await removeMilestone(id);
    } catch (error) {
      const isIssuesRejected = error instanceof ApiError && error.code === 'MILESTONE_HAS_ISSUES';
      const { success, data } = milestoneHasIssuesDetailsSchema.safeParse(
        isIssuesRejected ? error.details : undefined,
      );

      if (!success) {
        notify.error('마일스톤을 삭제하지 못했습니다. 다시 시도해 주세요.');
        return;
      }

      // 서버가 준 이슈 수로 거부를 알림
      const rejectedMessage = buildDeleteRejectedMessage(data);
      notify.error(rejectedMessage, { duration: 'long' });
      onIssuesStale();

      return;
    }

    notify.success(`"${title}" 마일스톤을 삭제했습니다.`);
    onDeleted?.();
  };

  return (
    <Tooltip content={canDelete ? undefined : `이슈 ${issueCount}개가 있어 삭제할 수 없습니다`}>
      <Button
        size="sm"
        aria-disabled={canDelete ? undefined : true}
        disabled={isPending}
        onClick={handleDelete}
        className="text-coral aria-disabled:border-muted aria-disabled:opacity-50"
      >
        삭제
      </Button>
    </Tooltip>
  );
}
