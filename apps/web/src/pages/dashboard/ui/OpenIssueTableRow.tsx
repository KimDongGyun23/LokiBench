import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import { IssueNumber } from '@/entities/issue/ui/IssueNumber';
import { NO_MILESTONE_LABEL } from '@/entities/milestone/model/constant';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import type { OpenIssueRow } from '@/pages/dashboard/model/open-issue-sort';
import { DdayText } from '@/shared/ui/DdayText';

interface OpenIssueTableRowProps {
  row: OpenIssueRow;
  onOpen: (issueId: number) => void;
}

/**
 * 열린 이슈 표의 한 줄을 그린다.
 *
 * - 행 어디를 눌러도 수정 창을 열고, 키보드로는 제목 버튼에서 Enter로 연다 (버튼 클릭이 행으로 올라감)
 * - 제목, 프로젝트, 마일스톤은 한 줄로 줄이고 전체 글자는 title로 보인다
 *
 * @param props.row 그릴 이슈와 그 프로젝트, 마일스톤
 * @param props.onOpen 행을 누르면 부를 함수 (이슈 id를 넘김)
 */
export function OpenIssueTableRow({
  row: { issue, project, milestone },
  onOpen,
}: OpenIssueTableRowProps) {
  const milestoneTitle = milestone?.title ?? NO_MILESTONE_LABEL;

  return (
    <tr
      onClick={() => onOpen(issue.id)}
      className="border-border hover:bg-raised cursor-pointer border-t *:py-2"
    >
      <td className="text-muted-fg text-center">
        <IssueNumber number={issue.number} />
      </td>
      <td className="pl-3.5">
        <span
          title={project.name}
          className="flex items-center gap-2"
        >
          <ProjectColorDot color={project.color} />
          <span className="truncate">{project.name}</span>
        </span>
      </td>
      <td className="pl-3.5">
        <button
          type="button"
          title={issue.title}
          className="focus-visible:ring-ring block max-w-full cursor-pointer truncate rounded-sm text-left font-medium outline-none focus-visible:ring-3"
        >
          {issue.title}
        </button>
      </td>
      <td
        title={milestoneTitle}
        className="text-muted-fg truncate pl-3.5"
      >
        {milestoneTitle}
      </td>
      <td className="text-center">{ISSUE_STATUS_LABEL[issue.status]}</td>
      <td className="text-center">{issue.due !== null && <DdayText due={issue.due} />}</td>
    </tr>
  );
}
