import { projectSchema } from '@lokibench/shared/contracts';

import { toProjectResponse } from './project.response';

describe('프로젝트 응답 모양', () => {
  test('JSON에는 날짜 타입이 없으므로 시각을 계약의 ISO 문자열로 바꿔 준다', () => {
    // Given
    const project = {
      id: 1,
      name: '독서 기록',
      color: 'indigo' as const,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
    };

    // When
    const response = toProjectResponse(project);

    // Then: 계약 스키마를 통과하고 시각은 UTC ISO 문자열임
    expect(projectSchema.parse(response)).toEqual({
      id: 1,
      name: '독서 기록',
      color: 'indigo',
      createdAt: '2026-10-01T00:00:00.000Z',
    });
  });
});
