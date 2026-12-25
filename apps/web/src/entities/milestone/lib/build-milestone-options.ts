import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import { toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import type { Milestone } from '@/entities/milestone/model/types';
import type { MilestoneKey } from '@/entities/milestone/model/types';
import type { SelectOption } from '@/shared/ui/Select';

// 마일스톤 메뉴를 만들 때 넘기는 값
interface BuildMilestoneOptionsParams {
  milestones: Milestone[];
  currentMilestoneId: number | null;
}

/**
 * 마일스톤 메뉴의 항목을 만든다.
 *
 * - 미지정 다음에 열린 마일스톤을 서버 순서대로 둔다
 * - 지금 든 마일스톤이 닫혔으면 구분선 아래 회색 "(닫힘)"으로 하나만 둔다 (다시 고를 수 없음)
 *
 * @param params.milestones 프로젝트의 마일스톤 (서버 순서)
 * @param params.currentMilestoneId 지금 든 마일스톤 id
 * @returns 드롭다운 항목
 */
export function buildMilestoneOptions({
  milestones,
  currentMilestoneId,
}: BuildMilestoneOptionsParams): SelectOption<MilestoneKey>[] {
  const options: SelectOption<MilestoneKey>[] = [
    { value: toMilestoneKey(null), label: NO_MILESTONE_LABEL },
    ...milestones
      .filter((milestone) => !isMilestoneClosed(milestone))
      .map(({ id, title }) => ({ value: toMilestoneKey(id), label: title })),
  ];

  const current = milestones.find(({ id }) => id === currentMilestoneId);

  // 든 마일스톤이 없거나 열려 있으면 위 목록에 이미 있음
  if (current === undefined || !isMilestoneClosed(current)) return options;

  return [
    ...options,
    {
      value: toMilestoneKey(current.id),
      label: `${current.title} (닫힘)`,
      disabled: true,
      separatorBefore: true,
    },
  ];
}
