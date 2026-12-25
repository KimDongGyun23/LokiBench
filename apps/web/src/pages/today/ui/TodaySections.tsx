import type { TodayRows } from '@/pages/today/model/build-today-rows';
import type { DueRow } from '@/pages/today/model/useTodayData';
import { CountedSection } from '@/shared/ui/CountedSection';
import { DdayText } from '@/shared/ui/DdayText';

import { MemoField } from './MemoField';
import { TodayRowItem } from './TodayRowItem';

interface TodaySectionsProps {
  // 보고 있는 날짜 (YYYY-MM-DD)
  date: string;
  rows: TodayRows;
  // 내일까지 마감인 이슈 (오늘을 볼 때만 있고, 지난 날을 볼 때는 null)
  dueRows: DueRow[] | null;
  // 서버에 저장돼 있는 그날 메모
  savedMemo: string;
  onMemoChange: (text: string) => void;
  onOpenIssue: (issueId: number) => void;
}

/**
 * 오늘 화면의 본문. 닫음, 진행, 새로 생김, 내일까지 마감, 메모를 차례로 그린다.
 *
 * - 항목이 없는 섹션도 숨기지 않고 "없음"을 보여 빈 날에도 모양이 같다
 * - 내일까지 마감은 지금 기준 목록이라 넘겨받았을 때만 그린다
 *
 * @param props.date 보고 있는 날짜
 * @param props.rows 그날 기록으로 만든 세 목록의 행
 * @param props.dueRows 내일까지 마감인 이슈의 행
 * @param props.savedMemo 서버에 저장돼 있는 그날 메모
 * @param props.onMemoChange 친 메모를 받는 함수
 * @param props.onOpenIssue 열 이슈의 id를 받는 함수
 */
export function TodaySections({
  date,
  rows,
  dueRows,
  savedMemo,
  onMemoChange,
  onOpenIssue,
}: TodaySectionsProps) {
  const changeSections = [
    { title: '닫음', sectionRows: rows.closed },
    { title: '진행', sectionRows: rows.progressed },
    { title: '새로 생김', sectionRows: rows.created },
  ];

  return (
    <div className="flex flex-col gap-6 px-7 pt-5 pb-10">
      {changeSections.map(({ title, sectionRows }) => (
        <CountedSection
          key={title}
          title={title}
          count={sectionRows.length}
        >
          {sectionRows.length === 0 ? (
            <EmptyRow />
          ) : (
            <ul className="flex flex-col gap-1">
              {sectionRows.map((row) => (
                <TodayRowItem
                  key={row.issue.id}
                  row={row}
                  trailing={row.change}
                  onOpen={onOpenIssue}
                />
              ))}
            </ul>
          )}
        </CountedSection>
      ))}
      {dueRows !== null && (
        <CountedSection
          title="내일까지 마감"
          count={dueRows.length}
        >
          {dueRows.length === 0 ? (
            <EmptyRow />
          ) : (
            <ul className="flex flex-col gap-1">
              {dueRows.map((row) => (
                <TodayRowItem
                  key={row.issue.id}
                  row={row}
                  trailing={<DdayText due={row.due} />}
                  onOpen={onOpenIssue}
                />
              ))}
            </ul>
          )}
        </CountedSection>
      )}
      <CountedSection title="메모">
        <MemoField
          key={date}
          date={date}
          savedText={savedMemo}
          onTextChange={onMemoChange}
        />
      </CountedSection>
    </div>
  );
}

function EmptyRow() {
  return <p className="text-faint text-control-md px-3.5 py-2">없음</p>;
}
