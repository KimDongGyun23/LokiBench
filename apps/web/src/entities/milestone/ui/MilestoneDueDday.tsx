import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import type { Milestone } from '@/entities/milestone/model/types';
import { DdayText } from '@/shared/ui/DdayText';

interface MilestoneDueDdayProps {
  milestone: Pick<Milestone, 'due' | 'closedAt'>;
}

/**
 * 마감을 한 칸만 보이는 요약 자리에서 마일스톤 마감을 D-n으로 그린다.
 *
 * - 열린 마일스톤은 D-n (마감 날짜는 툴팁), 마감이 없으면 회색 "없음"
 * - 닫힌 마일스톤은 남은 날이 뜻이 없으므로 그리지 않는다
 *
 * @param props.milestone 마감과 닫힘을 가진 마일스톤
 */
export function MilestoneDueDday({ milestone }: MilestoneDueDdayProps) {
  if (isMilestoneClosed(milestone)) return null;
  if (milestone.due === null) return <span className="text-faint">없음</span>;
  return <DdayText due={milestone.due} />;
}
