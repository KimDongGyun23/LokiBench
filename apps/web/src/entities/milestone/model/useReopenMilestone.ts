import type { Milestone } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import { notify } from '@/shared/ui/toast/notify';

// 재오픈에 넘기는 값
interface UseReopenMilestoneParams {
  milestone: Milestone;
}

/**
 * 닫힌 마일스톤 하나를 다시 연다. 관리 표와 상세 화면이 같이 쓴다.
 *
 * - 재오픈은 언제나 되므로 요청 전에 거부하지 않는다
 *
 * @param params.milestone 다시 열 마일스톤
 * @returns 다시 열기 함수, 요청 중 여부
 */
export function useReopenMilestone({ milestone }: UseReopenMilestoneParams) {
  const { id, title } = milestone;
  const { mutateAsync: reopenMilestone, isPending } = useMutation(milestoneMutations.reopen());

  const reopen = async () => {
    try {
      await reopenMilestone(id);
    } catch {
      notify.error('마일스톤을 다시 열지 못했습니다. 다시 시도해 주세요.');
      return;
    }

    notify.success(`"${title}" 마일스톤을 다시 열었습니다.`);
  };

  return { reopen, isPending };
}
