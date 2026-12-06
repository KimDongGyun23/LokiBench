import type { Issue, Milestone } from '@lokibench/shared/contracts';
import { Link2 } from 'lucide-react';
import { Link } from 'react-router';

import {
  type MilestoneIssueSummary,
  summarizeMilestoneIssues,
} from '@/entities/milestone/lib/summarize-milestone-issues';
import { MilestoneDateText } from '@/entities/milestone/ui/MilestoneDateText';
import { MilestoneCloseButton } from '@/features/close-milestone/ui/MilestoneCloseButton';
import { MilestoneDeleteButton } from '@/features/delete-milestone/ui/MilestoneDeleteButton';
import { MilestoneReopenButton } from '@/features/reopen-milestone/ui/MilestoneReopenButton';
import { cn } from '@/shared/lib/cn';

interface MilestoneProgressProps {
  summary: MilestoneIssueSummary | undefined;
}

// 진행 바와 "완료 / 전체", 이슈를 모르면 그리지 않고 든 이슈가 없으면 빈 바
function MilestoneProgress({ summary }: MilestoneProgressProps) {
  if (summary === undefined) return null;

  const { doneCount, totalCount } = summary;
  const percent = totalCount === 0 ? 0 : (doneCount / totalCount) * 100;

  return (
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
        {doneCount} / {totalCount}
      </span>
    </div>
  );
}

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
 * - 동작은 열린 행이면 닫기와 삭제, 닫힌 행이면 재오픈과 삭제다
 *
 * @param props.milestone 그릴 마일스톤
 * @param props.issues 마일스톤과 같은 프로젝트의 이슈 (모르면 없음)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 */
export function MilestoneRow({ milestone, issues, onIssuesStale }: MilestoneRowProps) {
  const { id, title, startDate, due, closedAt } = milestone;
  const isClosed = closedAt !== null;

  // 이 마일스톤에 든 이슈의 완료 수, 전체 수, 열린 이슈 번호 (이슈를 모르면 없음)
  const issueSummary = issues && summarizeMilestoneIssues({ issues, milestoneId: id });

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

      <td className="px-2.5">
        <MilestoneProgress summary={issueSummary} />
      </td>

      <td className="px-2.5 text-center">
        <MilestoneDateText date={startDate} />
      </td>

      <td className="px-2.5 text-center">
        <MilestoneDateText date={due} />
      </td>

      {/* 동작, 이슈를 모르면 버튼을 흐리지 않고 서버의 거부에 맡김 */}
      <td className="px-2.5">
        <div className="flex justify-center gap-1">
          {isClosed ? (
            <MilestoneReopenButton
              milestone={milestone}
              className="w-14"
            />
          ) : (
            <MilestoneCloseButton
              milestone={milestone}
              openIssueNumbers={issueSummary?.openIssueNumbers ?? []}
              onIssuesStale={onIssuesStale}
              className="w-14"
            />
          )}
          <MilestoneDeleteButton
            milestone={milestone}
            issueCount={issueSummary?.totalCount ?? 0}
            onIssuesStale={onIssuesStale}
          />
        </div>
      </td>
    </tr>
  );
}
