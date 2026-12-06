import { type Milestone, milestoneHasOpenIssuesDetailsSchema } from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { milestoneMutations } from '@/entities/milestone/api/mutation-options';
import { ApiError } from '@/shared/api/api-client';
import { notify } from '@/shared/ui/toast/notify';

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

// 닫기에 넘기는 값
interface UseCloseMilestoneParams {
  milestone: Milestone;
  openIssueNumbers: number[];
  onIssuesStale: () => void;
}

/**
 * 마일스톤 하나를 닫는다. 관리 표와 상세 화면이 같이 쓴다.
 *
 * - 열린 이슈가 있으면 요청 없이 거부 토스트를 띄운다
 * - 서버가 거부하면(다른 탭이 사이에 이슈를 바꿈) 서버가 준 번호로 같은 토스트를 띄우고 이슈를 다시 받게 한다
 * - 닫은 마일스톤은 목록이 새로 오면 자리가 바뀔 수 있어서, 결과 안내는 mutate 콜백 대신 mutateAsync를 기다려 띄운다
 *
 * @param params.milestone 닫을 마일스톤
 * @param params.openIssueNumbers 열린 이슈 번호 오름차순 (이슈를 모르면 빈 배열)
 * @param params.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @returns 닫을 수 있는지, 닫기 함수, 요청 중 여부
 */
export function useCloseMilestone({
  milestone,
  openIssueNumbers,
  onIssuesStale,
}: UseCloseMilestoneParams) {
  const { id, title } = milestone;
  const { mutateAsync: closeMilestone, isPending } = useMutation(milestoneMutations.close());

  const canClose = openIssueNumbers.length === 0;

  const close = async () => {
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

  return { canClose, close, isPending };
}
