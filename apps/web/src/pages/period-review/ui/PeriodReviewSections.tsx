import { STALLED_ISSUE_DAYS } from '@lokibench/shared/domain';

import type { StalledIssueRow } from '@/pages/period-review/model/pick-stalled-issues';
import type { ReviewUnit } from '@/pages/period-review/model/review-period';
import type { PeriodSummary } from '@/pages/period-review/model/summarize-period';
import { formatMonthDay } from '@/shared/lib/date';
import { CountedSection } from '@/shared/ui/CountedSection';
import { Tooltip } from '@/shared/ui/Tooltip';

import { PeriodStatCards } from './PeriodStatCards';
import { ReviewIssueRow } from './ReviewIssueRow';

interface PeriodReviewSectionsProps {
  unit: ReviewUnit;
  summary: PeriodSummary;
  // 바로 앞 기간의 집계
  previous: PeriodSummary;
  // 앞 기간을 부르는 이름 ("지난주", "지난달")
  previousName: string;
  // 7일 이상 멈춘 이슈 (주간의 이번 주를 볼 때만 있고, 그 밖에는 null)
  stalledRows: StalledIssueRow[] | null;
  // 닫은 날짜에 연도를 붙일지 정하는 지금 시각
  today: Date;
  onOpenIssue: (issueId: number) => void;
}

/**
 * 주간, 월간 화면의 본문. 숫자 카드 넷, 닫은 이슈 목록, 멈춘 이슈 목록을 차례로 그린다.
 *
 * - 닫은 이슈의 오른쪽 끝은 주간이 처리일, 월간이 처리일과 닫은 날짜다
 * - 항목이 없는 목록도 숨기지 않고 "없음"을 보인다
 * - 멈춘 이슈는 지금 기준 목록이라 넘겨받았을 때만 그린다
 *
 * @param props.unit 기간의 단위
 * @param props.summary 보고 있는 기간의 집계
 * @param props.previous 바로 앞 기간의 집계
 * @param props.previousName 앞 기간을 부르는 이름
 * @param props.stalledRows 7일 이상 멈춘 이슈의 행
 * @param props.today 지금 시각
 * @param props.onOpenIssue 열 이슈의 id를 받는 함수
 */
export function PeriodReviewSections({
  unit,
  summary,
  previous,
  previousName,
  stalledRows,
  today,
  onOpenIssue,
}: PeriodReviewSectionsProps) {
  return (
    <div className="flex flex-col gap-6 px-7 pt-5 pb-10">
      <PeriodStatCards
        summary={summary}
        previous={previous}
        previousName={previousName}
      />
      <CountedSection
        title="닫은 이슈"
        count={summary.closedCount}
      >
        {summary.closedRows.length === 0 ? (
          <EmptyRow />
        ) : (
          <ul className="flex flex-col gap-1">
            {summary.closedRows.map(({ issue, project, leadDays, closedAt }) => (
              <ReviewIssueRow
                key={issue.id}
                issue={issue}
                project={project}
                trailing={
                  unit === 'week'
                    ? `총 ${leadDays}d`
                    : `총 ${leadDays}d, ${formatMonthDay({ date: closedAt, today })} 닫힘`
                }
                onOpen={onOpenIssue}
              />
            ))}
          </ul>
        )}
      </CountedSection>
      {stalledRows !== null && (
        <CountedSection
          title={`${STALLED_ISSUE_DAYS}일 이상 멈춘 이슈`}
          count={stalledRows.length}
        >
          {stalledRows.length === 0 ? (
            <EmptyRow />
          ) : (
            <ul className="flex flex-col gap-1">
              {stalledRows.map(({ issue, project, dwellDays }) => (
                <ReviewIssueRow
                  key={issue.id}
                  issue={issue}
                  project={project}
                  trailing={
                    <Tooltip content="현재 구간 체류일">
                      <span
                        tabIndex={0}
                        className="text-coral focus-visible:ring-ring rounded-sm font-semibold outline-none focus-visible:ring-3"
                      >
                        {dwellDays}d
                      </span>
                    </Tooltip>
                  }
                  onOpen={onOpenIssue}
                />
              ))}
            </ul>
          )}
        </CountedSection>
      )}
    </div>
  );
}

function EmptyRow() {
  return <p className="text-faint text-control-md px-3.5 py-2">없음</p>;
}
