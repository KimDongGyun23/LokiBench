import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/test/test-data';

import { buildPeriodReportMarkdown } from './build-period-report-markdown';
import { readReviewPeriod } from './review-period';
import type { ClosedIssueRow, PeriodSummary } from './summarize-period';

const TODAY = new Date(2026, 9, 25, 9);
const WEEK = readReviewPeriod({ unit: 'week', value: '2026-10-19', today: TODAY });
const MONTH = readReviewPeriod({ unit: 'month', value: '2026-10-01', today: TODAY });

// 보고에 넣을 닫은 이슈 행을 만듦
function row(number: number, title: string, milestoneTitle: string | null): ClosedIssueRow {
  return {
    issue: buildIssueModel({ id: number, title, status: 'DONE' }),
    project: PROJECT_MODELS[0],
    milestone:
      milestoneTitle === null ? null : buildMilestoneModel({ id: 1, title: milestoneTitle }),
    leadDays: 4,
    closedAt: new Date(2026, 9, 22, 9),
  };
}

const SUMMARY: PeriodSummary = {
  closedCount: 6,
  createdCount: 10,
  averageLeadDays: 4.2,
  closedMilestoneTitles: ['책 상세 개편'],
  closedRows: [row(12, '완독 배지', null), row(15, '서평 본문 꾸미기', '책 상세 개편')],
};

const EMPTY_SUMMARY: PeriodSummary = {
  closedCount: 0,
  createdCount: 0,
  averageLeadDays: null,
  closedMilestoneTitles: [],
  closedRows: [],
};

describe('기간 보고 마크다운', () => {
  test('주간 보고에 그대로 붙여 넣을 수 있도록 기간 제목, 숫자 한 줄, 닫은 이슈를 차례로 적는다', () => {
    // When
    const markdown = buildPeriodReportMarkdown({ unit: 'week', period: WEEK, summary: SUMMARY });

    // Then
    expect(markdown).toBe(
      [
        '## 10/19 ~ 10/25 주간',
        '닫음 6, 새로 생김 10, 평균 처리일 4.2d',
        '- [미지정] #12 완독 배지',
        '- [책 상세 개편] #15 서평 본문 꾸미기',
        '',
      ].join('\n'),
    );
  });

  test('월간 보고는 어느 달인지 알 수 있도록 제목에 연도와 달을 적는다', () => {
    // When
    const markdown = buildPeriodReportMarkdown({ unit: 'month', period: MONTH, summary: SUMMARY });

    // Then
    expect(markdown).toBe(
      [
        '## 2026년 10월 월간',
        '닫음 6, 새로 생김 10, 평균 처리일 4.2d',
        '- [미지정] #12 완독 배지',
        '- [책 상세 개편] #15 서평 본문 꾸미기',
        '',
      ].join('\n'),
    );
  });

  test('빈 기간에도 보고 모양이 같도록 닫은 이슈가 없으면 없음을, 평균은 줄표를 적는다', () => {
    // When
    const markdown = buildPeriodReportMarkdown({
      unit: 'week',
      period: WEEK,
      summary: EMPTY_SUMMARY,
    });

    // Then
    expect(markdown).toBe(
      ['## 10/19 ~ 10/25 주간', '닫음 0, 새로 생김 0, 평균 처리일 -', '- 없음', ''].join('\n'),
    );
  });
});
