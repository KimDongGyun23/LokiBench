import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { Link2 } from 'lucide-react';
import { Link } from 'react-router';

import { summarizeMilestoneIssues } from '@/domains/milestones/utils/summarize-milestone-issues';
import { cn } from '@/lib/cn';
import { formatMonthDay } from '@/lib/date-format';

import { MilestoneRowActions } from './MilestoneRowActions';

interface MilestoneRowProps {
  milestone: Milestone;
  issues: Issue[] | undefined;
  onIssuesStale: () => void;
}

/**
 * 마일스톤 관리 표의 한 줄을 그린다.
 *
 * - 제목만 상세로 가는 링크이고, 마우스를 올리면 밑줄과 링크 아이콘이 보인다
 * - 닫힌 마일스톤은 제목, 진행, 날짜를 흐리게 보인다
 * - 이슈를 모르면 흐리지 않는다 (서버가 다시 막음)
 *
 * @param props.milestone 그릴 마일스톤
 * @param props.issues 마일스톤과 같은 프로젝트의 이슈 (모르면 없음)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 */
export function MilestoneRow({ milestone, issues, onIssuesStale }: MilestoneRowProps) {
  const { id, title, startDate, due, closedAt } = milestone;
  const isClosed = closedAt !== null;
  const today = new Date();

  // 이 마일스톤에 든 이슈의 완료 수, 전체 수, 열린 이슈 번호 (이슈를 모르면 없음)
  const issueSummary = issues && summarizeMilestoneIssues({ issues, milestoneId: id });

  // 진행을 모르거나 이슈가 없으면 빈 바
  const isEmptyBar = issueSummary === undefined || issueSummary.totalCount === 0;
  const percent = isEmptyBar ? 0 : (issueSummary.doneCount / issueSummary.totalCount) * 100;

  return (
    <tr
      className={cn(
        'border-line h-11.5 border-b last:border-b-0',
        isClosed && '*:not-last:opacity-50',
      )}
    >
      {/* 제목, 누르면 상세이고 마우스를 올리면 밑줄과 링크 아이콘 */}
      <td className="py-2.5 pl-3.5">
        <Link
          to={`/milestones/${id}`}
          className="group inline-flex max-w-full items-center gap-1.5 font-medium underline-offset-3 hover:underline"
        >
          <span className="truncate">{title}</span>
          <Link2 className="text-muted-fg invisible size-3 shrink-0 group-hover:visible" />
        </Link>
      </td>

      {/* 진행 바와 "완료 / 전체", 이슈를 모르면 빈 칸 */}
      <td className="px-2.5">
        {issueSummary && (
          <div className="flex items-center justify-center gap-2">
            <div
              aria-hidden
              className="bg-muted h-1.5 w-25 overflow-hidden rounded-full"
            >
              <div
                className="bg-mint h-full"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="text-muted-fg w-9.5 text-[11.5px] tabular-nums">
              {issueSummary.doneCount} / {issueSummary.totalCount}
            </span>
          </div>
        )}
      </td>

      {/* 시작 날짜, 없으면 회색 "없음" */}
      <td className="px-2.5 text-center tabular-nums">
        {startDate === null ? (
          <span className="text-faint">없음</span>
        ) : (
          formatMonthDay({ date: startDate, today })
        )}
      </td>

      {/* 마감 날짜, 없으면 회색 "없음" */}
      <td className="px-2.5 text-center tabular-nums">
        {due === null ? (
          <span className="text-faint">없음</span>
        ) : (
          formatMonthDay({ date: due, today })
        )}
      </td>

      {/* 동작 */}
      <td className="px-2.5">
        <MilestoneRowActions
          milestone={milestone}
          openIssueNumbers={issueSummary?.openIssueNumbers ?? []}
          issueCount={issueSummary?.totalCount ?? 0}
          onIssuesStale={onIssuesStale}
        />
      </td>
    </tr>
  );
}
