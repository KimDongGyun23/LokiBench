import {
  type Milestone,
  milestoneHasIssuesDetailsSchema,
  milestoneHasOpenIssuesDetailsSchema,
} from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';

import { Button } from '@/components/Button';
import { notify } from '@/components/toast/notify';
import { Tooltip } from '@/components/Tooltip';
import { milestoneMutations } from '@/domains/milestones/mutation-options';
import { ApiError } from '@/lib/api-client';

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
 * - 흐린 버튼을 누르면 요청 없이 거부 토스트를 띄운다
 * - 요청 중인 버튼은 막아서 같은 요청이 두 번 가지 않는다 (두 번째 삭제는 없는 마일스톤으로 실패함)
 * - 서버가 거부하면(다른 탭이 사이에 이슈를 바꿈) 서버가 준 값으로 같은 토스트를 띄우고 이슈를 다시 받게 한다
 * - 닫거나 지운 행은 목록이 새로 오면 사라질 수 있어서, 결과 안내는 mutate 콜백 대신 mutateAsync를 기다려 띄운다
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
  const { id, title, closedAt } = milestone;
  const isClosed = closedAt !== null;
  const canClose = openIssueNumbers.length === 0;
  const canDelete = issueCount === 0;

  const { mutateAsync: close, isPending: isClosePending } = useMutation(milestoneMutations.close());
  const { mutateAsync: reopen, isPending: isReopenPending } = useMutation(
    milestoneMutations.reopen(),
  );
  const { mutateAsync: remove, isPending: isRemovePending } = useMutation(
    milestoneMutations.remove(),
  );
  const { mutateAsync: restore } = useMutation(milestoneMutations.restore());

  // 닫기를 되돌리거나 재오픈을 누르면 다시 엶
  const reopenMilestone = async () => {
    try {
      await reopen(id);
      return true;
    } catch {
      notify.error('마일스톤을 다시 열지 못했습니다. 다시 시도해 주세요.');
      return false;
    }
  };

  // 지운 것을 되돌림 (그 사이 같은 이름이 생겼으면 서버가 거부함)
  const restoreMilestone = async () => {
    try {
      await restore(id);
    } catch (error) {
      const isTitleTaken = error instanceof ApiError && error.code === 'MILESTONE_TITLE_TAKEN';
      notify.error(
        isTitleTaken
          ? '같은 이름의 마일스톤이 있어 되살리지 못했습니다.'
          : '마일스톤을 되살리지 못했습니다. 다시 시도해 주세요.',
      );
    }
  };

  const handleClose = async () => {
    if (!canClose) {
      notify.error(buildCloseRejectedMessage({ openIssueNumbers }), { duration: 'long' });
      return;
    }

    try {
      await close(id);
    } catch (error) {
      // 서버가 준 열린 이슈 번호로 거부를 알림
      const isOpenIssuesRejected =
        error instanceof ApiError && error.code === 'MILESTONE_HAS_OPEN_ISSUES';
      const { success, data } = milestoneHasOpenIssuesDetailsSchema.safeParse(
        isOpenIssuesRejected ? error.details : undefined,
      );
      if (success) {
        notify.error(buildCloseRejectedMessage({ openIssueNumbers: data.openIssueNumbers }), {
          duration: 'long',
        });
        onIssuesStale();
        return;
      }

      notify.error('마일스톤을 닫지 못했습니다. 다시 시도해 주세요.');
      return;
    }

    notify.withUndo({
      message: `"${title}" 마일스톤을 닫았습니다.`,
      onUndo: () => void reopenMilestone(),
    });
  };

  const handleReopen = async () => {
    const isReopened = await reopenMilestone();
    if (isReopened) notify.success(`"${title}" 마일스톤을 다시 열었습니다.`);
  };

  const handleDelete = async () => {
    if (!canDelete) {
      notify.error(buildDeleteRejectedMessage({ issueCount }), { duration: 'long' });
      return;
    }

    try {
      await remove(id);
    } catch (error) {
      // 서버가 준 이슈 수로 거부를 알림
      const isIssuesRejected = error instanceof ApiError && error.code === 'MILESTONE_HAS_ISSUES';
      const { success, data } = milestoneHasIssuesDetailsSchema.safeParse(
        isIssuesRejected ? error.details : undefined,
      );
      if (success) {
        notify.error(buildDeleteRejectedMessage({ issueCount: data.issueCount }), {
          duration: 'long',
        });
        onIssuesStale();
        return;
      }

      notify.error('마일스톤을 삭제하지 못했습니다. 다시 시도해 주세요.');
      return;
    }

    notify.withUndo({
      message: `"${title}" 마일스톤을 삭제했습니다.`,
      onUndo: () => void restoreMilestone(),
    });
  };

  return (
    <div className="flex justify-center gap-1">
      {/* 닫힌 행은 재오픈 */}
      {isClosed && (
        <Button
          size="sm"
          disabled={isReopenPending}
          className="w-14"
          onClick={handleReopen}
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
            onClick={handleClose}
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
          onClick={handleDelete}
          className="text-coral aria-disabled:border-muted aria-disabled:opacity-50"
        >
          삭제
        </Button>
      </Tooltip>
    </div>
  );
}
