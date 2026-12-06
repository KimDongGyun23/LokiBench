import { type Milestone, milestoneHasIssuesDetailsSchema } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import { ApiError } from '@/shared/api/api-client';
import { notify } from '@/shared/ui/toast/notify';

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

// 삭제에 넘기는 값
interface UseDeleteMilestoneParams {
  milestone: Milestone;
  issueCount: number;
  onIssuesStale: () => void;
  onDeleted?: () => void;
}

/**
 * 마일스톤 하나를 지운다. 관리 표와 상세 화면이 같이 쓴다.
 *
 * - 끝난 것까지 든 이슈가 있으면 요청 없이 거부 토스트를 띄운다
 * - 서버가 거부하면(다른 탭이 사이에 이슈를 바꿈) 서버가 준 이슈 수로 같은 토스트를 띄우고 이슈를 다시 받게 한다
 * - 지운 마일스톤은 목록이 새로 오면 사라져서, 결과 안내는 mutate 콜백 대신 mutateAsync를 기다려 띄운다
 *
 * @param params.milestone 지울 마일스톤
 * @param params.issueCount 끝난 것까지 든 이슈 수 (이슈를 모르면 0)
 * @param params.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @param params.onDeleted 지우고 삭제를 알린 뒤 부름 (지운 마일스톤의 화면을 떠날 때 씀)
 * @returns 지울 수 있는지, 지우기 함수, 요청 중 여부
 */
export function useDeleteMilestone({
  milestone,
  issueCount,
  onIssuesStale,
  onDeleted,
}: UseDeleteMilestoneParams) {
  const { id, title } = milestone;
  const canDelete = issueCount === 0;

  const { mutateAsync: removeMilestone, isPending } = useMutation(milestoneMutations.remove());

  const remove = async () => {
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

  return { canDelete, remove, isPending };
}
