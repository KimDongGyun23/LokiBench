import { useId } from 'react';

import type { MilestoneProgressRow } from '@/pages/dashboard/model/build-milestone-progress-rows';

import { MilestoneProgressItem } from './MilestoneProgressItem';

interface MilestoneProgressCardProps {
  rows: MilestoneProgressRow[];
}

/**
 * 열린 마일스톤 진행률 카드를 그린다. 마일스톤이 없으면 목록 대신 안내 글만 보인다.
 *
 * @param props.rows 진행률 줄 (놓을 순서대로)
 */
export function MilestoneProgressCard({ rows }: MilestoneProgressCardProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="bg-surface border-border flex min-h-37.5 flex-col gap-2 rounded-xl border px-5 py-4.5"
    >
      <h3
        id={titleId}
        className="text-[13.5px] font-semibold"
      >
        열린 마일스톤 진행률
      </h3>
      {rows.length === 0 ? (
        <p className="text-muted-fg text-[13px]">없음</p>
      ) : (
        <ul
          aria-label="열린 마일스톤 진행률"
          className="flex flex-col text-[13px]"
        >
          {rows.map((row) => (
            <MilestoneProgressItem
              key={row.milestone.id}
              row={row}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
