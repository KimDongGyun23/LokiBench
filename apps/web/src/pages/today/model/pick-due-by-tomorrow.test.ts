import { buildIssueModel } from '@/test/test-data';

import { pickDueByTomorrow } from './pick-due-by-tomorrow';

// 2026-10-25 일요일. 내일은 10/26
const TODAY = new Date(2026, 9, 25, 9);

describe('내일까지 마감인 이슈 고르기', () => {
  test('곧 닥칠 일을 놓치지 않도록 마감이 내일 이하인 열린 이슈를 마감 빠른 순으로 준다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 1, title: '서평 쓰기', due: '2026-10-26' }),
      buildIssueModel({ id: 2, title: '책장 정리', due: '2026-10-27' }),
      buildIssueModel({ id: 3, title: '대출 반납', due: '2026-10-24', status: 'IN_PROGRESS' }),
      buildIssueModel({ id: 4, title: '읽을 책 고르기', due: '2026-10-25', status: 'IN_REVIEW' }),
      buildIssueModel({ id: 5, title: '독서 모임 신청' }),
    ];

    // When
    const picked = pickDueByTomorrow({ issues, today: TODAY });

    // Then: 지난 마감도 들고, 모레 마감과 마감 없음은 빠짐
    expect(picked.map(({ id }) => id)).toEqual([3, 4, 1]);
  });

  test('끝난 일은 할 일이 아니므로 닫힌 이슈는 뺀다', () => {
    // Given
    const issues = [
      buildIssueModel({
        id: 1,
        title: '서평 쓰기',
        due: '2026-10-25',
        status: 'DONE',
        closedAt: '2026-10-25T01:00:00.000Z',
      }),
    ];

    // When
    const picked = pickDueByTomorrow({ issues, today: TODAY });

    // Then
    expect(picked).toEqual([]);
  });

  test('순서가 흔들리지 않도록 마감이 같으면 번호순으로 준다', () => {
    // Given
    const issues = [
      buildIssueModel({ id: 1, number: 9, title: '서평 쓰기', due: '2026-10-25' }),
      buildIssueModel({ id: 2, number: 4, title: '책장 정리', due: '2026-10-25' }),
    ];

    // When
    const picked = pickDueByTomorrow({ issues, today: TODAY });

    // Then
    expect(picked.map(({ number }) => number)).toEqual([4, 9]);
  });
});
