import type { Milestone } from '@lokibench/shared/contracts';

import { type MilestoneProgress, MilestoneRow } from './MilestoneRow';

interface MilestoneTableProps {
  milestones: Milestone[];
  getProgress: (milestoneId: number) => MilestoneProgress | undefined;
  emptyLabel: string;
}

/**
 * 마일스톤 관리의 표를 그린다.
 *
 * - 순서는 받은 목록 그대로다
 *
 * @param props.milestones 필터로 거른 마일스톤
 * @param props.getProgress 마일스톤의 완료 수와 전체 수를 돌려주는 함수
 * @param props.emptyLabel 거른 결과가 없을 때 보일 문구
 */
export function MilestoneTable({ milestones, getProgress, emptyLabel }: MilestoneTableProps) {
  return (
    <div className="border-line bg-surface overflow-hidden rounded-xl border">
      <table
        aria-label="마일스톤"
        className="w-full table-fixed border-collapse text-left text-[12.5px]"
      >
        <thead>
          <tr className="border-line text-muted-fg bg-head border-b text-[11px] *:py-2 *:font-semibold">
            <th
              scope="col"
              className="pl-3.5"
            >
              제목
            </th>
            <th
              scope="col"
              className="w-46 text-center"
            >
              진행
            </th>
            <th
              scope="col"
              className="w-21 text-center"
            >
              시작
            </th>
            <th
              scope="col"
              className="w-21 text-center"
            >
              마감
            </th>
          </tr>
        </thead>

        <tbody>
          {milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              progress={getProgress(milestone.id)}
            />
          ))}
          {milestones.length === 0 && (
            <tr>
              <td
                colSpan={4}
                className="text-muted-fg py-4 text-center text-xs"
              >
                {emptyLabel}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
