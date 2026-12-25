import type { Milestone } from '@/entities/milestone/model/types';

import { buildMilestoneOptions } from './build-milestone-options';

/**
 * 테스트용 마일스톤을 만든다.
 */
function buildMilestone(fields: Pick<Milestone, 'id' | 'title'> & Partial<Milestone>): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: new Date('2026-10-01T00:00:00.000Z'),
    closedAt: null,
    ...fields,
  };
}

// 서버 순서 (열린 것 다음 닫힌 것)
const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '책 상세 개편' }),
  buildMilestone({ id: 8, title: '10월 버그 수정' }),
  buildMilestone({
    id: 9,
    title: '저자 검색 고도화',
    closedAt: new Date('2026-10-20T00:00:00.000Z'),
  }),
];

describe('마일스톤 메뉴', () => {
  test('닫힌 마일스톤에는 이슈를 넣을 수 없으므로 미지정과 열린 마일스톤만 서버 순서로 보인다', () => {
    // When
    const options = buildMilestoneOptions({ milestones: MILESTONES, currentMilestoneId: 7 });

    // Then
    expect(options.map(({ label }) => label)).toEqual(['미지정', '책 상세 개편', '10월 버그 수정']);
  });

  test('지금 든 마일스톤을 알 수 있도록 그것이 닫혔으면 구분선 아래 "(닫힘)"으로 하나만 보인다', () => {
    // When
    const options = buildMilestoneOptions({ milestones: MILESTONES, currentMilestoneId: 9 });

    // Then
    expect(options).toHaveLength(4);
    expect(options.at(-1)).toMatchObject({
      value: 'm9',
      label: '저자 검색 고도화 (닫힘)',
      separatorBefore: true,
    });
  });
});
