import { buildIssueModel, buildMilestoneModel, PROJECT_MODELS } from '@/test/test-data';

import { buildDailyReportMarkdown } from './build-daily-report-markdown';
import type { TodayRow } from './build-today-rows';

const PROJECT = PROJECT_MODELS[0];

// 보고에 넣을 행을 만듦
function row(number: number, title: string, milestoneTitle: string | null): TodayRow {
  return {
    issue: buildIssueModel({ id: number, title }),
    project: PROJECT,
    milestone:
      milestoneTitle === null ? null : buildMilestoneModel({ id: 1, title: milestoneTitle }),
    change: 'To do → In progress',
  };
}

describe('일일 보고 마크다운', () => {
  test('그대로 붙여 넣을 수 있도록 날짜 제목 아래 완료, 진행, 메모를 차례로 적는다', () => {
    // When
    const markdown = buildDailyReportMarkdown({
      date: '2026-10-25',
      closed: [row(25, 'sitemap lastmod 수정', null)],
      progressed: [row(26, '지출 삭제 처리 안 됨', '가계부 버그 수정')],
      memo: '상세 개편은 메모만 남음.',
    });

    // Then
    expect(markdown).toBe(
      [
        '## 10/25 일일 보고',
        '',
        '### 완료',
        '- [미지정] #25 sitemap lastmod 수정',
        '',
        '### 진행',
        '- [가계부 버그 수정] #26 지출 삭제 처리 안 됨',
        '',
        '### 메모',
        '상세 개편은 메모만 남음.',
        '',
      ].join('\n'),
    );
  });

  test('빈 날에도 보고 모양이 같도록 항목이 없으면 없음을, 메모가 비면 줄표를 적는다', () => {
    // When
    const markdown = buildDailyReportMarkdown({
      date: '2026-01-05',
      closed: [],
      progressed: [],
      memo: '',
    });

    // Then
    expect(markdown).toBe(
      [
        '## 1/5 일일 보고',
        '',
        '### 완료',
        '- 없음',
        '',
        '### 진행',
        '- 없음',
        '',
        '### 메모',
        '-',
        '',
      ].join('\n'),
    );
  });

  test('적은 그대로 전하도록 여러 줄 메모는 줄을 바꾸지 않고 넣는다', () => {
    // When
    const markdown = buildDailyReportMarkdown({
      date: '2026-10-25',
      closed: [],
      progressed: [],
      memo: '배포는 내일 오전\n\n- 재현 절차 정리',
    });

    // Then
    expect(markdown.endsWith('### 메모\n배포는 내일 오전\n\n- 재현 절차 정리\n')).toBe(true);
  });
});
