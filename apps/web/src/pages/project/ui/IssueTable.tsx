import type { Issue } from '@lokibench/shared/contracts';

import { sortIssues, type TableSort } from '@/pages/project/model/table-sort';

import { IssueTableRow } from './IssueTableRow';

interface IssueTableProps {
  label: string;
  issues: Issue[];
  sort: TableSort;
  onOpenIssue: (issueId: number) => void;
}

/**
 * 레인 하나의 이슈를 번호, 제목, 상태, 생성, 마감 열의 표로 그린다.
 *
 * - 열 폭을 고정하고 제목 열만 남는 폭을 가져서 레인끼리 열 줄이 맞는다
 *
 * @param props.label 표 이름 (레인 제목)
 * @param props.issues 레인의 이슈
 * @param props.sort 정렬 기준
 * @param props.onOpenIssue 행을 누르면 부를 함수
 */
export function IssueTable({ label, issues, sort, onOpenIssue }: IssueTableProps) {
  return (
    <table
      aria-label={label}
      className="border-border w-full table-fixed border-collapse border-t text-left text-[12.5px]"
    >
      <thead>
        <tr className="text-muted-fg bg-head text-[11px] *:py-2 *:font-semibold">
          <th
            scope="col"
            className="w-16 text-center"
          >
            번호
          </th>
          <th
            scope="col"
            className="pl-3.5"
          >
            제목
          </th>
          <th
            scope="col"
            className="w-28 text-center"
          >
            상태
          </th>
          <th
            scope="col"
            className="w-24 text-center"
          >
            생성
          </th>
          <th
            scope="col"
            className="w-24 text-center"
          >
            마감
          </th>
        </tr>
      </thead>
      <tbody>
        {sortIssues(issues, sort).map((issue) => (
          <IssueTableRow
            key={issue.id}
            issue={issue}
            onOpen={onOpenIssue}
          />
        ))}
        {issues.length === 0 && (
          <tr className="border-border border-t">
            <td
              colSpan={5}
              className="text-muted-fg py-4 text-center text-xs"
            >
              이슈 없음
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
