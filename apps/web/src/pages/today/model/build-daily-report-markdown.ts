import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import { dayjs } from '@/shared/lib/dayjs';

import type { TodayRow } from './build-today-rows';

interface BuildDailyReportMarkdownParams {
  // 보고할 날짜 (YYYY-MM-DD)
  date: string;
  closed: TodayRow[];
  progressed: TodayRow[];
  memo: string;
}

/**
 * 하루의 닫음, 진행, 메모를 일일 보고 마크다운으로 적는다.
 *
 * - 항목은 화면의 목록과 같은 순서로 적고, 변화 글자는 넣지 않는다
 * - 항목이 없는 섹션은 "- 없음", 빈 메모는 "-"로 채워 빈 날에도 모양이 같다
 *
 * @param params.date 보고할 날짜
 * @param params.closed 닫음 목록의 행
 * @param params.progressed 진행 목록의 행
 * @param params.memo 그날 메모 원문
 * @returns 맨 끝에 줄바꿈이 하나 있는 마크다운
 */
export function buildDailyReportMarkdown({
  date,
  closed,
  progressed,
  memo,
}: BuildDailyReportMarkdownParams): string {
  const toItemLines = (rows: TodayRow[]) =>
    rows.length === 0
      ? ['- 없음']
      : rows.map(
          ({ issue, milestone }) =>
            `- [${milestone?.title ?? NO_MILESTONE_LABEL}] #${issue.number} ${issue.title}`,
        );

  const lines = [
    `## ${dayjs(date).format('M/D')} 일일 보고`,
    '',
    '### 완료',
    ...toItemLines(closed),
    '',
    '### 진행',
    ...toItemLines(progressed),
    '',
    '### 메모',
    memo === '' ? '-' : memo,
  ];

  return `${lines.join('\n')}\n`;
}
