import type { Issue } from '@/entities/issue/model/schema';
import type { Milestone } from '@/entities/milestone/model/types';

import { MilestoneRow } from './MilestoneRow';

interface MilestoneTableProps {
  milestones: Milestone[];
  issues: Issue[] | undefined;
  onIssuesStale: () => void;
  emptyLabel: string;
}

/**
 * 마일스톤 관리의 표를 그린다.
 *
 * - 순서는 받은 목록 그대로다
 *
 * @param props.milestones 필터로 거른 마일스톤
 * @param props.issues 마일스톤과 같은 프로젝트의 이슈 (모르면 없음)
 * @param props.onIssuesStale 서버가 거부해 화면의 이슈 목록이 낡았을 때 부름
 * @param props.emptyLabel 거른 결과가 없을 때 보일 문구
 */
export function MilestoneTable({
  milestones,
  issues,
  emptyLabel,
  onIssuesStale,
}: MilestoneTableProps) {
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
            <th
              scope="col"
              className="w-30 text-center"
            >
              동작
            </th>
          </tr>
        </thead>

        <tbody>
          {milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              issues={issues}
              onIssuesStale={onIssuesStale}
            />
          ))}
          {milestones.length === 0 && (
            <tr>
              <td
                colSpan={5}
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
