import type { ReactNode } from 'react';

import { IssueNumber } from '@/entities/issue/ui/IssueNumber';
import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import type { TodayRow } from '@/pages/today/model/build-today-rows';

interface TodayRowItemProps {
  row: Pick<TodayRow, 'issue' | 'project' | 'milestone'>;
  // 행 오른쪽 끝에 둘 내용 (변화 글자나 D-n)
  trailing: ReactNode;
  onOpen: (issueId: number) => void;
}

/**
 * 오늘 화면 목록의 한 줄. 번호, 제목, 마일스톤을 왼쪽에, 변화를 오른쪽 끝에 둔다.
 *
 * - 행 어디를 눌러도 이슈를 열고, 키보드로는 제목 버튼에서 연다
 *
 * @param props.row 이슈와 그 프로젝트, 마일스톤
 * @param props.trailing 오른쪽 끝에 둘 내용
 * @param props.onOpen 열 이슈의 id를 받는 함수
 */
export function TodayRowItem({
  row: { issue, project, milestone },
  trailing,
  onOpen,
}: TodayRowItemProps) {
  return (
    <li
      onClick={() => onOpen(issue.id)}
      className="bg-surface hover:bg-raised text-control-md flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-3.5"
    >
      <span className="text-muted-fg flex w-30 shrink-0 items-center gap-2">
        <ProjectColorDot color={project.color} />
        <IssueNumber number={issue.number} />
      </span>
      <button
        type="button"
        title={issue.title}
        className="focus-visible:ring-ring min-w-0 cursor-pointer truncate rounded-sm text-left font-medium outline-none focus-visible:ring-3"
      >
        {issue.title}
      </button>
      <span className="bg-muted text-muted-fg max-w-50 shrink-0 truncate rounded-full px-2 py-0.5 text-[11px]">
        {milestone?.title ?? NO_MILESTONE_LABEL}
      </span>
      <span className="text-muted-fg ml-auto shrink-0 pl-2.5 text-[11px]">{trailing}</span>
    </li>
  );
}
