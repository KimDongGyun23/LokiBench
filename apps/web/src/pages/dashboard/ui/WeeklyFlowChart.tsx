import type { IssueTrends } from '@lokibench/shared/contracts';

import { toDateParts } from '@/shared/lib/date';

// 가장 큰 막대의 높이 (px)
const BAR_MAX_HEIGHT = 96;

interface WeeklyFlowChartProps {
  weeks: IssueTrends['weeks'];
}

/**
 * 주마다 만든 이슈 수와 닫은 이슈 수를 나란한 막대 둘로 그린다.
 *
 * - 높이는 두 계열을 통틀은 최댓값 대비이고, 0이면 2px 선만 보인다
 * - 막대 위에 값을 두되 0이면 숨기고, 막대 아래에 그 주 월요일 날짜를 둔다 (좁은 칸이라 해가 달라도 M/D)
 *
 * @param props.weeks 오래된 주부터 12주
 */
export function WeeklyFlowChart({ weeks }: WeeklyFlowChartProps) {
  const maxCount = Math.max(...weeks.flatMap((week) => [week.createdCount, week.closedCount]));

  // 최댓값 대비 막대 높이 (0이어도 2px 선은 보임)
  const toBarHeight = (count: number) =>
    maxCount === 0 ? 2 : Math.max(2, Math.round((count / maxCount) * BAR_MAX_HEIGHT));

  return (
    <div className="bg-surface border-border flex flex-col gap-3 rounded-xl border px-5 py-4.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[13.5px] font-semibold">주간 생성 vs 닫음</h3>
        <span className="text-muted-fg flex items-center gap-2.5 text-xs">
          <span className="flex items-center gap-1">
            <span className="bg-muted h-2 w-3.5 rounded-[2px]" />
            생성
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-lime h-2 w-3.5 rounded-[2px]" />
            닫음
          </span>
        </span>
      </div>
      <ul
        aria-label="주간 생성 vs 닫음"
        className="flex items-end gap-1"
      >
        {weeks.map((week) => {
          const { month, day } = toDateParts(week.weekStart);

          return (
            <li
              key={week.weekStart}
              className="flex flex-1 flex-col items-center gap-1.5"
            >
              <span className="flex items-end gap-0.5">
                <span className="flex flex-col items-center gap-0.5">
                  {week.createdCount > 0 && (
                    <span className="text-faint text-[10.5px] tabular-nums">
                      {week.createdCount}
                    </span>
                  )}
                  <span
                    className="bg-muted block w-2.5 rounded-t-[2px]"
                    style={{ height: toBarHeight(week.createdCount) }}
                  />
                </span>
                <span className="flex flex-col items-center gap-0.5">
                  {week.closedCount > 0 && (
                    <span className="text-faint text-[10.5px] tabular-nums">
                      {week.closedCount}
                    </span>
                  )}
                  <span
                    className="bg-lime block w-2.5 rounded-t-[2px]"
                    style={{ height: toBarHeight(week.closedCount) }}
                  />
                </span>
              </span>
              <span className="text-muted-fg text-[10.5px] tabular-nums">
                {month}/{day}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
