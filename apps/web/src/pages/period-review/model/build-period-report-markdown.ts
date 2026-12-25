import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';

import type { ReviewPeriod, ReviewUnit } from './review-period';
import { formatAverageLeadDays, type PeriodSummary } from './summarize-period';

// 보고 제목 끝에 붙는 단위 이름
const REPORT_NAME: Record<ReviewUnit, string> = {
  week: '주간',
  month: '월간',
};

interface BuildPeriodReportMarkdownParams {
  unit: ReviewUnit;
  period: ReviewPeriod;
  summary: PeriodSummary;
}

/**
 * 한 기간의 숫자와 닫은 이슈를 주간, 월간 보고 마크다운으로 적는다.
 *
 * - 항목은 화면의 닫은 이슈 목록과 같은 순서로 적는다
 * - 닫은 이슈가 없으면 "- 없음"으로 채워 빈 기간에도 모양이 같다
 * - 닫은 마일스톤과 지난 기간의 숫자는 넣지 않는다
 *
 * @param params.unit 기간의 단위
 * @param params.period 보고할 기간
 * @param params.summary 그 기간의 집계
 * @returns 맨 끝에 줄바꿈이 하나 있는 마크다운
 */
export function buildPeriodReportMarkdown({
  unit,
  period,
  summary: { closedCount, createdCount, averageLeadDays, closedRows },
}: BuildPeriodReportMarkdownParams): string {
  const lines = [
    `## ${period.label} ${REPORT_NAME[unit]}`,
    `닫음 ${closedCount}, 새로 생김 ${createdCount}, 평균 처리일 ${formatAverageLeadDays(averageLeadDays)}`,
    ...(closedRows.length === 0
      ? ['- 없음']
      : closedRows.map(
          ({ issue, milestone }) =>
            `- [${milestone?.title ?? NO_MILESTONE_LABEL}] #${issue.number} ${issue.title}`,
        )),
  ];

  return `${lines.join('\n')}\n`;
}
