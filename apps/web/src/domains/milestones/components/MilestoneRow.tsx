import type { Milestone } from '@lokibench/shared/contracts';
import { Link2 } from 'lucide-react';
import { Link } from 'react-router';

import { cn } from '@/lib/cn';
import { formatMonthDay } from '@/lib/date-format';

// 진행 칸에 보일 완료 수와 전체 수
export interface MilestoneProgress {
  doneCount: number;
  totalCount: number;
}

interface MilestoneRowProps {
  milestone: Milestone;
  progress: MilestoneProgress | undefined;
}

/**
 * 마일스톤 관리 표의 한 줄을 그린다.
 *
 * - 제목만 상세로 가는 링크이고, 마우스를 올리면 밑줄과 링크 아이콘이 보인다
 * - 닫힌 마일스톤은 제목, 진행, 날짜를 흐리게 보인다
 *
 * @param props.milestone 그릴 마일스톤
 * @param props.progress 완료 수와 전체 수 (모르면 없음)
 */
export function MilestoneRow({ milestone, progress }: MilestoneRowProps) {
  const { id, title, startDate, due, closedAt } = milestone;
  const isClosed = closedAt !== null;
  const today = new Date();

  // 진행을 모르거나 이슈가 없으면 빈 바
  const isEmptyBar = progress === undefined || progress.totalCount === 0;
  const percent = isEmptyBar ? 0 : (progress.doneCount / progress.totalCount) * 100;

  return (
    <tr className={cn('border-line h-11.5 border-b last:border-b-0', isClosed && '*:opacity-50')}>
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
        {progress && (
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
              {progress.doneCount} / {progress.totalCount}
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
    </tr>
  );
}
