import {
  formatAverageLeadDays,
  type PeriodSummary,
} from '@/pages/period-review/model/summarize-period';
import { StatCard } from '@/shared/ui/StatCard';

interface PeriodStatCardsProps {
  summary: PeriodSummary;
  // 바로 앞 기간의 집계
  previous: PeriodSummary;
  // 앞 기간을 부르는 이름 ("지난주", "지난달")
  previousName: string;
}

/**
 * 한 기간의 숫자 카드 넷을 한 줄에 그린다.
 *
 * - 닫음, 새로 생김, 평균 처리일 아래에는 바로 앞 기간의 값을 적어 견주게 한다
 * - 닫은 마일스톤 아래에는 그 마일스톤의 제목을 적는다
 *
 * @param props.summary 보고 있는 기간의 집계
 * @param props.previous 바로 앞 기간의 집계
 * @param props.previousName 앞 기간을 부르는 이름
 */
export function PeriodStatCards({ summary, previous, previousName }: PeriodStatCardsProps) {
  const { closedMilestoneTitles } = summary;
  const closedMilestoneNames =
    closedMilestoneTitles.length === 0 ? undefined : closedMilestoneTitles.join(', ');

  return (
    <div className="grid grid-cols-4 gap-2.5">
      <StatCard
        label="닫음"
        value={String(summary.closedCount)}
        hint={`${previousName} ${previous.closedCount}`}
      />
      <StatCard
        label="새로 생김"
        value={String(summary.createdCount)}
        hint={`${previousName} ${previous.createdCount}`}
      />
      <StatCard
        label="평균 처리일"
        value={formatAverageLeadDays(summary.averageLeadDays)}
        hint={`${previousName} ${formatAverageLeadDays(previous.averageLeadDays)}`}
      />
      <StatCard
        label="닫은 마일스톤"
        value={String(closedMilestoneTitles.length)}
        hint={closedMilestoneNames ?? '없음'}
        hintTooltip={closedMilestoneNames}
      />
    </div>
  );
}
