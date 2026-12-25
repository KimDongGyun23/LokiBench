import { isMilestoneClosed } from './is-milestone-closed';

describe('마일스톤 닫힘', () => {
  test('닫은 시각이 있으면 닫힌 마일스톤으로 본다', () => {
    // When, Then
    expect(isMilestoneClosed({ closedAt: new Date('2026-12-01T03:00:00.000Z') })).toBe(true);
    expect(isMilestoneClosed({ closedAt: null })).toBe(false);
  });
});
