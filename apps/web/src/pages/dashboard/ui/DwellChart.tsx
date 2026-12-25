import type { IssueTrends } from '@lokibench/shared/contracts';
import type { OpenIssueStatus } from '@lokibench/shared/domain';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';

// 체류일을 보일 상태 (닫힌 Done은 머무는 단계가 아님)
const DWELL_STATUSES: OpenIssueStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW'];

interface DwellChartProps {
  averageDwellDays: IssueTrends['averageDwellDays'];
}

/**
 * 열린 상태마다 평균 체류일을 가로 막대로 그린다.
 *
 * - 막대 길이는 세 값 중 최댓값 대비이고, 회색 바탕 위에 그린다
 *
 * @param props.averageDwellDays 상태별 평균 체류일
 */
export function DwellChart({ averageDwellDays }: DwellChartProps) {
  const maxDays = Math.max(...DWELL_STATUSES.map((status) => averageDwellDays[status]));

  return (
    <div className="bg-surface border-border flex flex-col gap-2 rounded-xl border px-5 py-4.5">
      <h3 className="text-[13.5px] font-semibold">구간별 평균 체류일</h3>
      <ul
        aria-label="구간별 평균 체류일"
        className="flex flex-col text-[13px]"
      >
        {DWELL_STATUSES.map((status) => {
          const days = averageDwellDays[status];

          return (
            <li
              key={status}
              className="flex items-center gap-2.5 py-1.75"
            >
              <span className="w-22 shrink-0">{ISSUE_STATUS_LABEL[status]}</span>
              <span className="bg-raised h-1.5 flex-1 overflow-hidden rounded-full">
                <span
                  className="bg-sky block h-full rounded-full"
                  style={{ width: maxDays === 0 ? 0 : `${(days / maxDays) * 100}%` }}
                />
              </span>
              <span className="text-muted-fg w-12 shrink-0 text-right tabular-nums">
                {days.toFixed(1)}d
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
