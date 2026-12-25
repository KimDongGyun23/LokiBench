import { fromMilestoneKey, milestoneKeySchema, toMilestoneKey } from './milestone-key';

describe('마일스톤 키', () => {
  test('레인과 메뉴가 같은 키를 쓰도록 마일스톤은 m{id}, 미지정은 none으로 바꾼다', () => {
    // When, Then
    expect(toMilestoneKey(7)).toBe('m7');
    expect(toMilestoneKey(null)).toBe('none');
  });

  test('저장할 때 마일스톤 id로 되돌리도록 키를 id로, 미지정은 null로 바꾼다', () => {
    // When, Then
    expect(fromMilestoneKey('m7')).toBe(7);
    expect(fromMilestoneKey('none')).toBeNull();
  });

  test('손상된 저장 값을 키로 믿지 않도록 id가 양수가 아니거나 모양이 다르면 거른다', () => {
    // When, Then
    expect(milestoneKeySchema.safeParse('m7').success).toBe(true);
    expect(milestoneKeySchema.safeParse('none').success).toBe(true);
    expect(milestoneKeySchema.safeParse('m0').success).toBe(false);
    expect(milestoneKeySchema.safeParse('7').success).toBe(false);
  });
});
