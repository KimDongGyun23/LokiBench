import type { Issue } from '@lokibench/shared/contracts';
import { CLOSED_ISSUE_STATUS } from '@lokibench/shared/values';
import { useId } from 'react';

import { summarizeMilestoneIssues } from '@/domains/milestones/utils/summarize-milestone-issues';
import { cn } from '@/lib/cn';

interface MilestoneIssueBoxProps {
  milestoneId: number;
  issues: Issue[] | undefined;
}

/**
 * 마일스톤 상세 오른쪽의 이슈 상자를 그린다.
 *
 * - 머리에 진행 바와 "완료 / 전체"를 두고, 이슈를 모르면 비워 둔다
 * - 할 일부터 끝난 것 순서로 두고 끝난 이슈는 흐리게 보인다
 * - 오른쪽 칸이 화면 높이를 넘으면 이 상자의 목록만 스크롤된다
 *
 * @param props.milestoneId 이슈를 모을 마일스톤 id
 * @param props.issues 프로젝트의 이슈 전부 (받기 전이거나 받지 못했으면 없음)
 */
export function MilestoneIssueBox({ milestoneId, issues }: MilestoneIssueBoxProps) {
  const headingId = useId();
  const summary = issues && summarizeMilestoneIssues({ issues, milestoneId });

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
            <li
              key={id}
              className={cn(
                'flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1.5',
                status === CLOSED_ISSUE_STATUS && 'opacity-50',
              )}
            >
              <span className="text-muted-fg shrink-0 font-mono tabular-nums">#{number}</span>
              <span className="truncate">{title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
