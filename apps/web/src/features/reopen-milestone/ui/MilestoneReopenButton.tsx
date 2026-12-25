import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import type { Milestone } from '@/entities/milestone/model/types';
import { Button } from '@/shared/ui/Button';
import { notify } from '@/shared/ui/toast/notify';

interface MilestoneReopenButtonProps {
  milestone: Milestone;
  className?: string;
}

/**
 * 닫힌 마일스톤을 다시 여는 버튼을 그린다.
 *
 * - 재오픈은 언제나 되므로 요청 전에 거부하지 않는다
 * - 요청 중에는 막아서 같은 요청이 두 번 가지 않는다
 *
 * @param props.milestone 다시 열 마일스톤
 * @param props.className 버튼 크기 같은 놓을 자리의 꾸밈
 */
export function MilestoneReopenButton({ milestone, className }: MilestoneReopenButtonProps) {
  const { id, title } = milestone;
  const { mutateAsync: reopenMilestone, isPending } = useMutation(milestoneMutations.reopen());

  // 다시 열고 결과를 알림
  const handleReopen = async () => {
    try {
      await reopenMilestone(id);
    } catch {
      notify.error('마일스톤을 다시 열지 못했습니다. 다시 시도해 주세요.');
      return;
    }

    notify.success(`"${title}" 마일스톤을 다시 열었습니다.`);
  };

  return (
    <Button
      size="sm"
      disabled={isPending}
      onClick={handleReopen}
      className={className}
    >
      재오픈
    </Button>
  );
}
