import {
  type OpenIssueRow,
  type OpenIssueSort,
  sortOpenIssueRows,
} from '@/pages/dashboard/model/open-issue-sort';
import { SortableHeader } from '@/shared/ui/SortableHeader';

import { OpenIssueTableRow } from './OpenIssueTableRow';

interface OpenIssueTableProps {
  rows: OpenIssueRow[];
  sort: OpenIssueSort;
  onSortChange: (sort: OpenIssueSort) => void;
  onOpenIssue: (issueId: number) => void;
}

/**
 * 모든 프로젝트의 열린 이슈를 번호, 프로젝트, 제목, 마일스톤, 상태, 마감 열의 표 하나로 그린다.
 *
 * - 열 폭을 고정하고 제목 열만 남는 폭을 가진다
 * - 열린 이슈가 없으면 표 대신 안내 글만 보인다
 *
 * @param props.rows 열린 이슈 줄
 * @param props.sort 정렬 기준
 * @param props.onSortChange 열 머리를 눌러 정렬을 바꾸면 부를 함수
 * @param props.onOpenIssue 행을 누르면 부를 함수
 */
export function OpenIssueTable({ rows, sort, onSortChange, onOpenIssue }: OpenIssueTableProps) {
  if (rows.length === 0) return <p className="text-muted-fg text-[13px]">열린 이슈 없음</p>;

  return (
    <table
      aria-label="열린 이슈"
      className="border-border bg-surface w-full table-fixed border-collapse rounded-xl border text-left text-[12.5px]"
    >
      <thead>
        <tr className="text-muted-fg bg-head text-[11px] *:py-2 *:font-semibold">
          <SortableHeader
            column="number"
            label="번호"
            sort={sort}
            onSortChange={onSortChange}
            className="w-22.5 text-center"
          />
          <SortableHeader
            column="project"
            label="프로젝트"
            sort={sort}
            onSortChange={onSortChange}
            className="w-30 pl-3.5"
          />
          <SortableHeader
            column="title"
            label="제목"
            sort={sort}
            onSortChange={onSortChange}
            className="pl-3.5"
          />
          <SortableHeader
            column="milestone"
            label="마일스톤"
            sort={sort}
            onSortChange={onSortChange}
            className="w-50 pl-3.5"
          />
          <SortableHeader
            column="status"
            label="상태"
            sort={sort}
            onSortChange={onSortChange}
            className="w-30 text-center"
          />
          <SortableHeader
            column="due"
            label="마감"
            sort={sort}
            onSortChange={onSortChange}
            className="w-20 text-center"
          />
        </tr>
      </thead>
      <tbody>
        {sortOpenIssueRows(rows, sort).map((row) => (
          <OpenIssueTableRow
            key={row.issue.id}
            row={row}
            onOpen={onOpenIssue}
          />
        ))}
      </tbody>
    </table>
  );
}
