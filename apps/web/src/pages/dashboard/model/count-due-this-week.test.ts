import { buildIssueModel } from '@/pages/dashboard/test-data';

import { countDueThisWeek } from './count-due-this-week';

// 2026-12-09 수요일. 이번 주는 12/7(월)부터 12/13(일)까지
const TODAY = new Date(2026, 11, 9, 9);

describe('이번 주 마감 수', () => {
  test('이번 주 안에 처리할 일을 세도록 마감이 이번 주 일요일 이하인 열린 이슈를 센다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 1, title: '12월 지출 정리', due: '2026-12-13' }),
      buildIssueModel({ id: 2, title: '카드 명세서 확인', due: '2026-12-14' }),
      buildIssueModel({ id: 3, title: '영수증 모으기', due: '2026-11-30', status: 'IN_PROGRESS' }),
      buildIssueModel({ id: 4, title: '예산 세우기' }),
    ];

    // When
    const count = countDueThisWeek({ issues, today: TODAY });

    // Then: 일요일 마감과 이미 지난 마감은 들고, 다음 주 월요일과 마감 없음은 빠짐
    expect(count).toBe(2);
  });

  test('끝난 일은 할 일이 아니므로 마감이 이번 주여도 닫힌 이슈는 세지 않는다', () => {
    // Given
    const issues = [
      buildIssueModel({
        id: 1,
        title: '12월 지출 정리',
        due: '2026-12-10',
        status: 'DONE',
        closedAt: '2026-12-08T03:00:00.000Z',
      }),
    ];

    // When
    const count = countDueThisWeek({ issues, today: TODAY });

    // Then
    expect(count).toBe(0);
  });

  test('일요일에도 같은 주를 보도록 오늘이 일요일이면 그날까지가 이번 주다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 1, title: '12월 지출 정리', due: '2026-12-13' }),
      buildIssueModel({ id: 2, title: '카드 명세서 확인', due: '2026-12-14' }),
    ];

    // When
    const count = countDueThisWeek({ issues, today: new Date(2026, 11, 13, 22) });

    // Then
    expect(count).toBe(1);
  });
});
