import type { Milestone } from '@/entities/milestone/model/types';
import { Markdown } from '@/shared/ui/Markdown';

// 개요의 세 칸 (순서와 이름은 고정)
const OVERVIEW_FIELDS = [
  { name: 'background', label: '배경' },
  { name: 'solution', label: '해결방안' },
  { name: 'expectedEffect', label: '기대효과' },
] as const;

interface MilestoneOverviewProps {
  milestone: Milestone;
}

/**
 * 마일스톤 상세 왼쪽의 개요(배경, 해결방안, 기대효과)와 메모를 보기로 그린다.
 *
 * - 네 칸이 모두 비면 무엇을 적을지 알리는 점선 안내 상자 하나만 보인다
 * - 개요의 빈 칸은 회색 "비어 있음"이고, 메모가 비면 메모 영역이 없다
 *
 * @param props.milestone 보일 마일스톤
 */
export function MilestoneOverview({ milestone }: MilestoneOverviewProps) {
  const { memo } = milestone;
  const isOverviewEmpty = OVERVIEW_FIELDS.every(({ name }) => milestone[name] === '');

  // 네 칸 모두 비면 안내 상자만
  if (isOverviewEmpty && memo === '') {
    return (
      <div className="border-border rounded-lg border border-dashed px-5 py-6">
        <p className="text-[13px] font-semibold">아직 내용이 없습니다</p>
        <p className="text-muted-fg mt-1.5 text-xs leading-[1.6]">
          배경, 해결방안, 기대효과를 적어 두면 이슈를 나눌 때 기준이 됩니다. 오른쪽 아래 [수정]으로
          시작합니다.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* 개요: 칸 이름은 작은 회색, 내용은 들여씀 */}
      <section className="flex flex-col gap-4">
        <h2 className="text-[13px] font-semibold">개요</h2>
        {OVERVIEW_FIELDS.map(({ name, label }) => (
          <div
            key={name}
            className="flex flex-col gap-1.5"
          >
            <h3 className="text-muted-fg text-xs">{label}</h3>
            <div className="pl-3.5">
              {milestone[name] === '' ? (
                <p className="text-faint text-[13px]">비어 있음</p>
              ) : (
                <Markdown source={milestone[name]} />
              )}
            </div>
          </div>
        ))}
      </section>

      {/* 메모: 개요와 가는 선으로 나눔, 비면 영역 없음 */}
      {memo !== '' && (
        <section className="border-line mt-6 flex flex-col gap-3 border-t pt-6">
          <h2 className="text-[13px] font-semibold">메모</h2>
          <div className="pl-3.5">
            <Markdown source={memo} />
          </div>
        </section>
      )}
    </div>
  );
}
