import type { IssueTrends } from '@lokibench/shared/contracts';

import { StatCard } from '@/shared/ui/StatCard';

import { DwellChart } from './DwellChart';
import { WeeklyFlowChart } from './WeeklyFlowChart';

interface TrendSectionProps {
  trends: IssueTrends;
}

/**
 * 최근 12주의 숫자 카드 셋과 주간 생성 vs 닫음, 구간별 평균 체류일 차트를 배치한다.
 *
 * - 대상이 없는 평균 처리일과 마감 준수율은 단위 없이 - 로 보인다
 *
 * @param props.trends 서버가 계산한 최근 12주 추이
 */
export function TrendSection({
  trends: { weeks, averageLeadDays, dueComplianceRate, averageDwellDays },
}: TrendSectionProps) {
  const closedCount = weeks.reduce((sum, week) => sum + week.closedCount, 0);

  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        <StatCard
          label="주 평균 처리량"
          value={(closedCount / weeks.length).toFixed(1)}
        />
        <StatCard
          label="평균 처리일"
          value={averageLeadDays === null ? '-' : `${averageLeadDays.toFixed(1)}d`}
        />
        <StatCard
          label="마감 준수율"
          value={dueComplianceRate === null ? '-' : `${Math.round(dueComplianceRate * 100)}%`}
        />
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="col-span-2">
          <WeeklyFlowChart weeks={weeks} />
        </div>
        <DwellChart averageDwellDays={averageDwellDays} />
      </div>
    </>
  );
}
