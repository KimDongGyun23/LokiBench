import { toProjectModel } from './project.entity';

describe('도메인 모양', () => {
  test('도메인이 시각으로 바로 계산하도록 DB의 ISO 문자열을 Date로 바꿔 준다', () => {
    // Given: DB에서 읽은 행
    const entity = {
      id: 1,
      name: '이사 준비',
      color: 'sky' as const,
      createdAt: '2026-10-01T00:00:00.000Z',
    };

    // When
    const project = toProjectModel(entity);

    // Then
    expect(project).toEqual({
      id: 1,
      name: '이사 준비',
      color: 'sky',
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
    });
  });

  test('DB를 직접 고쳐 깨진 행을 바로 찾도록 시각으로 읽을 수 없으면 행 id와 열 이름을 담아 던진다', () => {
    // Given: 시각으로 읽을 수 없는 created_at
    const entity = { id: 7, name: '가계부', color: 'teal' as const, createdAt: '' };

    // When
    const attempt = () => toProjectModel(entity);

    // Then
    expect(attempt).toThrow('projects.created_at 시각 형식이 잘못됨: id=7');
  });
});
