import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/values';
import { useId, useState } from 'react';

import { summarizeMilestoneIssues } from '@/entities/milestone/lib/summarize-milestone-issues';
import { NewIssueForm } from '@/features/create-issue/ui/NewIssueForm';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';

// 이슈 폼에 넘길 값 (새 이슈면 프로젝트와 마일스톤, 수정이면 이슈 id)
type IssueFormTarget =
  | { kind: 'new'; projectId: number; milestoneId: number | null }
  | { kind: 'edit'; issueId: number };

interface MilestoneIssueBoxProps {
  milestone: Milestone;
  issues: Issue[] | undefined;
}

/**
 * 마일스톤 상세 오른쪽의 이슈 상자를 그린다.
 *
 * - 머리에 진행 바와 "완료 / 전체"를 두고, 이슈를 모르면 비워 둔다
 * - 할 일부터 끝난 것 순서로 두고 끝난 이슈는 흐리게 보인다
 * - 오른쪽 칸이 화면 높이를 넘으면 이 상자의 목록만 스크롤되고 [+ 이슈]는 늘 보인다
 * - 이슈를 누르면 수정 폼, [+ 이슈]는 프로젝트와 이 마일스톤이 골라진 새 이슈 폼을 연다
 * - 닫힌 마일스톤에는 일을 더하지 않으므로 [+ 이슈]가 없다
 *
 * @param props.milestone 이슈를 모을 마일스톤
 * @param props.issues 프로젝트의 이슈 전부 (받기 전이거나 받지 못했으면 없음)
 */
export function MilestoneIssueBox({ milestone, issues }: MilestoneIssueBoxProps) {
  const { id: milestoneId, projectId, closedAt } = milestone;
  const headingId = useId();
  const [issueFormTarget, setIssueFormTarget] = useState<IssueFormTarget | null>(null);
  const summary = issues && summarizeMilestoneIssues({ issues, milestoneId });
  const closeIssueForm = () => setIssueFormTarget(null);

  // 이슈가 없으면 빈 바
  const percent =
    summary === undefined || summary.totalCount === 0
      ? 0
      : (summary.doneCount / summary.totalCount) * 100;

  return (
    <section
      aria-labelledby={headingId}
      className="border-border flex min-h-0 flex-col rounded-lg border text-xs"
    >
      {/* 머리: 이름, 진행 바, 완료 / 전체 */}
      <div className="flex items-center gap-2.5 px-3 pt-2.5 pb-2">
        <h2
          id={headingId}
          className="text-muted-fg shrink-0"
        >
          이슈
        </h2>
        {summary && (
          <>
            <div
              aria-hidden
              className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full"
            >
              <div
                className="bg-mint h-full"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="text-muted-fg shrink-0 text-[11.5px] tabular-nums">
              {summary.doneCount} / {summary.totalCount}
            </span>
          </>
        )}
      </div>

      {/* 목록: 번호와 제목 한 줄, 넘치면 이 안에서만 스크롤 */}
      {summary && summary.totalCount === 0 && <p className="text-faint px-3 pb-3">이슈 없음</p>}
      {summary && summary.totalCount > 0 && (
        <ul className="min-h-0 overflow-y-auto px-1.5 pb-1.5">
          {summary.orderedIssues.map(({ id, number, title, status }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setIssueFormTarget({ kind: 'edit', issueId: id })}
                className={cn(
                  'hover:bg-raised flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-left',
                  status === CLOSED_ISSUE_STATUS && 'opacity-50',
                )}
              >
                <span className="text-muted-fg shrink-0 font-mono tabular-nums">#{number}</span>
                <span className="truncate">{title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 바닥: 목록이 스크롤되어도 늘 보이는 [+ 이슈] */}
      {closedAt === null && (
        <div className="border-border flex shrink-0 justify-end border-t px-2 py-1.5">
          <Button
            size="sm"
            onClick={() => setIssueFormTarget({ kind: 'new', projectId, milestoneId })}
            className="text-muted-fg border-transparent"
          >
            + 이슈
          </Button>
        </div>
      )}

      <FormDialog
        open={issueFormTarget !== null}
        onClose={closeIssueForm}
      >
        {issueFormTarget?.kind === 'new' && (
          <NewIssueForm
            projectId={issueFormTarget.projectId}
            milestoneId={issueFormTarget.milestoneId}
            onClose={closeIssueForm}
          />
        )}
        {issueFormTarget?.kind === 'edit' && (
          <EditIssueForm
            issueId={issueFormTarget.issueId}
            onClose={closeIssueForm}
          />
        )}
      </FormDialog>
    </section>
  );
}
