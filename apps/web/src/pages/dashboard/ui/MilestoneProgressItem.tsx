import { PROJECT_COLORS } from '@lokibench/shared/domain';
import { Link, useNavigate } from 'react-router';

import { toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import { MilestoneDueDday } from '@/entities/milestone/ui/MilestoneDueDday';
import { MilestoneProgress } from '@/entities/milestone/ui/MilestoneProgress';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import type { MilestoneProgressRow } from '@/pages/dashboard/model/build-milestone-progress-rows';
import { Tooltip } from '@/shared/ui/Tooltip';

interface MilestoneProgressItemProps {
  row: MilestoneProgressRow;
}

/**
 * 열린 마일스톤 하나의 제목, 닫힌 이슈 비율 막대, 닫힌 수 / 전체 수, 마감 D-n을 한 줄로 그린다.
 *
 * - 막대는 회색 바탕 위에 프로젝트 색으로 채워 숫자와 D-n 칸 위치가 행마다 같다
 * - 행을 누르면 그 프로젝트 보드로 가서 그 마일스톤 레인을 펼친다 (키보드는 제목 링크)
 *
 * @param props.row 그릴 마일스톤과 그 프로젝트, 닫힌 수, 전체 수
 */
export function MilestoneProgressItem({
  row: { milestone, project, doneCount, totalCount },
}: MilestoneProgressItemProps) {
  const navigate = useNavigate();
  const to = `/projects/${project.id}`;
  const state = { expandLane: toMilestoneKey(milestone.id) };

  return (
    <li
      onClick={() => void navigate(to, { state })}
      className="hover:bg-raised -mx-2 flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.75"
    >
      <span className="flex w-45 shrink-0 items-center gap-2">
        <ProjectColorDot color={project.color} />
        <Tooltip content={milestone.title}>
          <Link
            to={to}
            state={state}
            onClick={(event) => event.stopPropagation()}
            className="focus-visible:ring-ring truncate rounded-sm outline-none focus-visible:ring-3"
          >
            {milestone.title}
          </Link>
        </Tooltip>
      </span>
      <MilestoneProgress
        doneCount={doneCount}
        totalCount={totalCount}
        fillColor={PROJECT_COLORS[project.color]}
        barClassName="flex-1"
        countClassName="w-12 shrink-0 text-right"
      />
      <span className="ml-2.5 w-12 shrink-0 text-center">
        <MilestoneDueDday milestone={milestone} />
      </span>
    </li>
  );
}
