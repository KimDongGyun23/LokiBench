import { isIssueClosed } from '@lokibench/shared/domain';
import type { ReactNode } from 'react';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import type { Issue } from '@/entities/issue/model/schema';
import { IssueNumber } from '@/entities/issue/ui/IssueNumber';
import type { Project } from '@/entities/project/model/types';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import { cn } from '@/shared/lib/cn';

interface ReviewIssueRowProps {
  issue: Issue;
  project: Project;
  // 행 오른쪽 끝에 둘 내용 (처리일이나 체류일)
  trailing: ReactNode;
  onOpen: (issueId: number) => void;
}

/**
 * 주간, 월간 화면 목록의 한 줄. 번호, 제목, 상태를 차례로 두고 오른쪽 끝에 날수를 둔다.
 *
 * - 행 어디를 눌러도 이슈를 열고, 키보드로는 제목 버튼에서 연다
 * - 닫힌 이슈의 행은 흐리게 보인다
 *
 * @param props.issue 이슈
 * @param props.project 이슈의 프로젝트
 * @param props.trailing 오른쪽 끝에 둘 내용
 * @param props.onOpen 열 이슈의 id를 받는 함수
 */
export function ReviewIssueRow({ issue, project, trailing, onOpen }: ReviewIssueRowProps) {
  return (
    <li
      onClick={() => onOpen(issue.id)}
      className={cn(
        'bg-surface hover:bg-raised text-control-md flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-3.5',
        isIssueClosed(issue) && 'opacity-55',
      )}
    >
      <span className="text-muted-fg flex w-30 shrink-0 items-center gap-2">
        <ProjectColorDot color={project.color} />
        <IssueNumber number={issue.number} />
      </span>
      <button
        type="button"
        title={issue.title}
        className="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer truncate rounded-sm text-left font-medium outline-none focus-visible:ring-3"
      >
        {issue.title}
      </button>
      <span className="text-muted-fg w-32.5 shrink-0 text-[11px]">
        {ISSUE_STATUS_LABEL[issue.status]}
      </span>
      <span className="text-muted-fg shrink-0 text-right text-[11px] tabular-nums">{trailing}</span>
    </li>
  );
}
