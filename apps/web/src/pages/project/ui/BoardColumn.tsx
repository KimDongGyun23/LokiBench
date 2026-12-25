import { useDroppable } from '@dnd-kit/core';
import { issueSchema } from '@lokibench/shared/contracts';
import type { IssueStatus } from '@lokibench/shared/domain';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import type { Issue } from '@/entities/issue/model/schema';
import { toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import { type DropTarget, type DropVerdict, judgeDrop } from '@/pages/project/model/board-drop';
import { cn } from '@/shared/lib/cn';

import { IssueCard } from './IssueCard';

// 끄는 동안 열에 보일 표시 (지금 자리는 표시하지 않음)
const DROP_VERDICT_CLASS: Record<DropVerdict, string> = {
  same: '',
  allowed: 'bg-sky/10 outline outline-sky',
  'closed-lane-change': 'outline outline-dashed outline-coral',
};

interface BoardColumnProps {
  milestoneId: number | null;
  status: IssueStatus;
  issues: Issue[];
  isEmptyLane: boolean;
  onOpenIssue: (issueId: number) => void;
}

/**
 * 레인 안의 상태 열 하나를 그린다.
 *
 * - 머리는 상태 이름과 카드 수이고, 카드가 없어도 놓을 자리 높이를 남긴다
 * - 카드를 끄는 동안 놓을 수 있으면 파란 바탕, 없으면 빨간 점선을 보인다
 *
 * @param props.milestoneId 레인의 마일스톤 id (미지정이면 null)
 * @param props.status 이 열의 상태
 * @param props.issues 이 열에 놓을 이슈 (놓을 순서대로)
 * @param props.isEmptyLane 레인에 이슈가 하나도 없는지
 * @param props.onOpenIssue 카드를 누르면 부를 함수
 */
export function BoardColumn({
  milestoneId,
  status,
  issues,
  isEmptyLane,
  onOpenIssue,
}: BoardColumnProps) {
  const label = ISSUE_STATUS_LABEL[status];
  const target: DropTarget = { status, milestoneId };
  const { setNodeRef, active } = useDroppable({
    id: `${toMilestoneKey(milestoneId)}:${status}`,
    data: target,
  });

  const dragging = issueSchema.safeParse(active?.data.current);
  const verdict = dragging.success ? judgeDrop({ issue: dragging.data, to: target }) : null;

  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={label}
      className={cn(
        'flex min-h-15 min-w-0 flex-col gap-1.5 rounded-md p-1.5',
        verdict && DROP_VERDICT_CLASS[verdict],
      )}
    >
      <div className="text-muted-fg flex justify-between px-0.5 text-xs">
        <span>{label}</span>
        <span className="tabular-nums">{issues.length}</span>
      </div>
      {issues.map((issue) => (
        <IssueCard
          key={issue.id}
          issue={issue}
          onOpen={onOpenIssue}
        />
      ))}
      {isEmptyLane && status === 'TODO' && (
        <p className="border-border text-faint rounded-md border border-dashed py-3 text-center text-xs">
          이슈 없음
        </p>
      )}
    </div>
  );
}
