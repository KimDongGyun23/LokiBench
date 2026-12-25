import { milestoneHasOpenIssuesDetailsSchema } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import type { Milestone } from '@/entities/milestone/model/types';
import { ApiError } from '@/shared/api/api-client';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { notify } from '@/shared/ui/toast/notify';
import { Tooltip } from '@/shared/ui/Tooltip';

// 닫기 거부 토스트에 보일 열린 이슈 번호 수
const SHOWN_ISSUE_NUMBER_COUNT = 3;

// 닫기 거부 문구에 넣을 값
interface BuildCloseRejectedMessageParams {
  openIssueNumbers: number[];
}

/**
 * 닫기 거부 토스트 문구를 만든다.
 *
 * - 번호는 앞 3개까지 보이고 나머지는 개수로 줄인다
 *
 * @param params.openIssueNumbers 열린 이슈 번호 오름차순
 * @returns 토스트 문구
 */
function buildCloseRejectedMessage({ openIssueNumbers }: BuildCloseRejectedMessageParams) {
  const shown = openIssueNumbers.slice(0, SHOWN_ISSUE_NUMBER_COUNT).map((number) => `#${number}`);
  const restCount = openIssueNumbers.length - shown.length;

  // 번호 목록이 중간에서 줄바꿈되지 않도록 그 안의 공백은 줄바꿈 없는 공백으로 둠
  const rest = restCount > 0 ? `\u00a0외\u00a0${restCount}` : '';

  return `열린 이슈 ${openIssueNumbers.length}개가 남아 있어 닫을 수 없습니다: ${shown.join(',\u00a0')}${rest}`;
}

interface MilestoneCloseButtonProps {
  milestone: Milestone;
  openIssueNumbers: number[];
  onIssuesStale: () => void;
  className?: string;
}

/**
 * 열린 마일스톤을 닫는 버튼을 그린다. 관리 표와 상세 화면이 같이 쓴다.
 *
 * - 열린 이슈가 있으면 흐리고 툴팁으로 개수를 보이며, 누르면 요청 없이 거부 토스트를 띄운다
 * - 흐린 버튼도 눌러서 거부 안내를 볼 수 있도록 disabled 대신 aria-disabled를 쓴다
 * - 서버가 거부하면(다른 탭이 사이에 이슈를 바꿈) 서버가 준 번호로 같은 토스트를 띄우고 이슈를 다시 받게 한다
 * - 닫은 마일스톤은 목록이 새로 오면 자리가 바뀔 수 있어서, 결과 안내는 mutate 콜백 대신 mutateAsync를 기다려 띄운다
 * - 요청 중에는 막아서 같은 요청이 두 번 가지 않는다
 *
 * @param props.milestone 닫을 마일스톤
 * @param props.openIssueNumbers 열린 이슈 번호 오름차순 (이슈를 모르면 빈 배열)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @param props.className 버튼 크기 같은 놓을 자리의 꾸밈
 */
export function MilestoneCloseButton({
  milestone,
  openIssueNumbers,
  onIssuesStale,
  className,
}: MilestoneCloseButtonProps) {
  const { id, title } = milestone;
  const { mutateAsync: closeMilestone, isPending } = useMutation(milestoneMutations.close());

  const canClose = openIssueNumbers.length === 0;

  // 열린 이슈가 없으면 닫고 결과를 알림
  const handleClose = async () => {
    if (!canClose) {
      const rejectedMessage = buildCloseRejectedMessage({ openIssueNumbers });
      notify.error(rejectedMessage, { duration: 'long' });
      return;
    }

    try {
      await closeMilestone(id);
    } catch (error) {
      const isOpenIssuesRejected =
        error instanceof ApiError && error.code === 'MILESTONE_HAS_OPEN_ISSUES';
      const { success, data } = milestoneHasOpenIssuesDetailsSchema.safeParse(
        isOpenIssuesRejected ? error.details : undefined,
      );

      if (!success) {
        notify.error('마일스톤을 닫지 못했습니다. 다시 시도해 주세요.');
        return;
      }

      // 서버가 준 열린 이슈 번호로 거부를 알림
      const rejectedMessage = buildCloseRejectedMessage(data);
      notify.error(rejectedMessage, { duration: 'long' });
      onIssuesStale();

      return;
    }

    notify.success(`"${title}" 마일스톤을 닫았습니다.`);
  };

  return (
    <Tooltip content={canClose ? undefined : `열린 이슈 ${openIssueNumbers.length}개`}>
      <Button
        size="sm"
        aria-disabled={canClose ? undefined : true}
        disabled={isPending}
        onClick={handleClose}
        className={cn('aria-disabled:text-faint aria-disabled:border-muted', className)}
      >
        닫기
      </Button>
    </Tooltip>
  );
}
