import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';

import { Button } from '@/components/Button';
import { Tooltip } from '@/components/Tooltip';
import { MilestoneDateSummary } from '@/domains/milestones/components/MilestoneDateSummary';
import { useCloseMilestone } from '@/domains/milestones/hooks/useCloseMilestone';
import { useDeleteMilestone } from '@/domains/milestones/hooks/useDeleteMilestone';
import { useReopenMilestone } from '@/domains/milestones/hooks/useReopenMilestone';
import { summarizeMilestoneIssues } from '@/domains/milestones/utils/summarize-milestone-issues';
import { ProjectColorDot } from '@/domains/projects/ProjectColorDot';

import { MilestoneIssueBox } from './MilestoneIssueBox';

interface MilestoneSidePanelProps {
  milestone: Milestone;
  project: Project | undefined;
  issues: Issue[] | undefined;
  onIssuesStale: () => void;
  onDeleted: () => void;
}

/**
 * 마일스톤 상세 오른쪽 칸(프로젝트, 날짜, 이슈 상자, 버튼 줄)을 그린다.
 *
 * - 왼쪽 글을 스크롤해도 제자리에 있고 화면 높이를 넘지 않는다 (넘치면 이슈 목록만 스크롤)
 * - 이슈를 모르면 닫기와 삭제를 흐리지 않고 서버의 거부에 맡긴다
 * - 흐린 버튼도 눌러서 거부 안내를 볼 수 있도록 disabled 대신 aria-disabled를 쓴다
 * - 요청 중인 버튼은 막아서 같은 요청이 두 번 가지 않는다
 *
 * @param props.milestone 보일 마일스톤
 * @param props.project 마일스톤의 프로젝트 (받기 전이면 없음)
 * @param props.issues 프로젝트의 이슈 전부 (받기 전이거나 받지 못했으면 없음)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @param props.onDeleted 지운 뒤 부름
 */
export function MilestoneSidePanel({
  milestone,
  project,
  issues,
  onIssuesStale,
  onDeleted,
}: MilestoneSidePanelProps) {
  const summary = issues && summarizeMilestoneIssues({ issues, milestoneId: milestone.id });
  const openIssueNumbers = summary?.openIssueNumbers ?? [];
  const issueCount = summary?.totalCount ?? 0;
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
  } = useDeleteMilestone({ milestone, issueCount, onIssuesStale, onDeleted });

  return (
    <div className="sticky top-0 flex max-h-[calc(100dvh-7rem)] flex-col gap-3">
      {/* 프로젝트: 색 점과 이름 */}
      <div className="border-border flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
        <span className="text-muted-fg shrink-0">프로젝트</span>
        {project && (
          <span className="flex min-w-0 items-center gap-2">
            <ProjectColorDot color={project.color} />
            <span className="truncate">{project.name}</span>
          </span>
        )}
      </div>

      <MilestoneDateSummary milestone={milestone} />

      <MilestoneIssueBox
        milestoneId={milestone.id}
        issues={issues}
      />

      {/* 버튼 줄: 열림은 닫기와 삭제, 닫힘은 재오픈과 삭제 */}
      <div className="mt-3 flex justify-end gap-2">
        {isClosed && (
          <Button
            size="sm"
            disabled={isReopenPending}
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
              className="aria-disabled:text-faint aria-disabled:border-muted"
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
    </div>
  );
}
