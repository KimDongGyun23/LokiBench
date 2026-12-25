import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { dailyMemoQueries } from '@/entities/daily-memo/api/query-options';
import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { buildDailyReportMarkdown } from '@/pages/today/model/build-daily-report-markdown';
import { buildTodayRows, type TodayRow } from '@/pages/today/model/build-today-rows';
import { pickDueByTomorrow } from '@/pages/today/model/pick-due-by-tomorrow';
import { readViewedDate } from '@/pages/today/model/read-viewed-date';
import { copyText } from '@/shared/lib/copy-text';
import { dayjs } from '@/shared/lib/dayjs';
import { Button } from '@/shared/ui/Button';
import { CountedSection } from '@/shared/ui/CountedSection';
import { DdayText } from '@/shared/ui/DdayText';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PageNotice } from '@/shared/ui/PageNotice';
import { PeriodToolbar } from '@/shared/ui/PeriodToolbar';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';
import { TopBar } from '@/shared/ui/TopBar';

import { MemoField } from './ui/MemoField';
import { TodayRowItem } from './ui/TodayRowItem';

// 주소에서 보는 날짜를 담는 이름
const DATE_PARAM = 'date';

// 요일 한 글자 (dayjs의 day()와 같은 순서, 일요일이 0)
const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 오늘 화면. 하루 동안 닫은 이슈, 진행한 이슈, 새로 생긴 이슈와 곧 마감인 이슈를 보인다.
 *
 * - 보는 날짜는 주소에 두고, 없으면 오늘이다. 오늘보다 뒤이거나 읽을 수 없는 날짜는 주소에서 지운다
 * - 닫음, 진행, 새로 생김은 그날의 기록으로 만들어 지난 날도 그대로 보이고, 내일까지 마감은 지금 기준이라 오늘에만 보인다
 * - [마크다운 복사]는 보는 날짜의 닫음, 진행과 입력칸에 지금 있는 메모를 일일 보고로 클립보드에 넣는다
 * - 하나라도 받지 못하면 안내와 [다시 시도]를 보이고, 날짜 이동은 남겨 둔다
 */
export function TodayPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get(DATE_PARAM);
  // 메모를 치는 동안 자정이 지나도 보던 날이 바뀌지 않도록, 오늘은 화면을 열 때와 창으로 돌아올 때만 잡음 (아래 effect)
  const [today, setToday] = useState(() => dayjs().format('YYYY-MM-DD'));
  const date = readViewedDate({ value: dateParam, today: dayjs(today).toDate() });
  const isToday = date === today;
  const viewedDay = dayjs(date);

  const changesQuery = useQuery(issueQueries.dailyChanges(date));
  const issuesQuery = useQuery(issueQueries.listAll());
  const milestonesQuery = useQuery(milestoneQueries.listAll());
  const projectsQuery = useQuery(projectQueries.list());
  const memoQuery = useQuery(dailyMemoQueries.detail(date));
  const queries = [changesQuery, issuesQuery, milestonesQuery, projectsQuery, memoQuery];
  const [editingIssueId, setEditingIssueId] = useState<number | null>(null);
  // 아직 저장 전인 글까지 복사할 수 있도록 입력칸이 알려 준 글을 날짜와 함께 둠
  const memoDraftRef = useRef<{ date: string; text: string }>(null);

  // 오늘을 볼 때는 주소에 날짜를 두지 않음
  const moveTo = (nextDate: string, options?: { replace: boolean }) => {
    setSearchParams(nextDate === today ? {} : { [DATE_PARAM]: nextDate }, options);
  };

  const hasStaleDateParam = dateParam !== null && (dateParam !== date || isToday);

  // 받지 못한 목록만 다시 받음
  const retry = () => {
    for (const query of queries) {
      if (query.isError) void query.refetch();
    }
  };

  const { data: changes } = changesQuery;
  const { data: issues } = issuesQuery;
  const { data: milestones } = milestonesQuery;
  const { data: projects } = projectsQuery;

  const { data: memo } = memoQuery;
  const canCopy =
    changes !== undefined &&
    issues !== undefined &&
    milestones !== undefined &&
    projects !== undefined &&
    memo !== undefined;

  const copyReport = async () => {
    if (!canCopy) return;

    const { closed, progressed } = buildTodayRows({ changes, issues, projects, milestones });
    const memoDraft = memoDraftRef.current;
    await copyText(
      buildDailyReportMarkdown({
        date,
        closed,
        progressed,
        memo: memoDraft?.date === date ? memoDraft.text : memo.text,
      }),
    );
  };

  let content: ReactNode;
  // 받은 목록이 있으면 다시 받기에 실패해도 화면을 그대로 둠
  if (queries.some((query) => query.data === undefined && query.isError)) {
    content = (
      <PageNotice
        title="오늘을 불러오지 못했습니다"
        description="잠시 후 다시 시도해 주세요."
        action={
          <Button
            variant="primary"
            disabled={queries.some((query) => query.isFetching)}
            onClick={retry}
          >
            다시 시도
          </Button>
        }
      />
    );
  } else if (
    changes === undefined ||
    issues === undefined ||
    milestones === undefined ||
    projects === undefined ||
    memo === undefined
  ) {
    content = (
      <Skeleton
        label="오늘 불러오는 중"
        className="flex flex-col gap-6 px-7 pt-5"
      >
        <SkeletonBar className="h-16 rounded-[10px]" />
        <SkeletonBar className="h-16 rounded-[10px]" />
        <SkeletonBar className="h-16 rounded-[10px]" />
      </Skeleton>
    );
  } else {
    const rows = buildTodayRows({ changes, issues, projects, milestones });
    const dueIssues = isToday ? pickDueByTomorrow({ issues, today: dayjs(today).toDate() }) : [];
    const dueRows = dueIssues.flatMap((issue) => {
      const project = projects.find(({ id }) => id === issue.projectId);
      if (project === undefined || issue.due === null) return [];
      const milestone = milestones.find(({ id }) => id === issue.milestoneId) ?? null;
      return [{ issue, project, milestone, due: issue.due }];
    });

    const renderRows = (sectionRows: TodayRow[]) =>
      sectionRows.length === 0 ? (
        <EmptyRow />
      ) : (
        <ul className="flex flex-col gap-1">
          {sectionRows.map((row) => (
            <TodayRowItem
              key={row.issue.id}
              row={row}
              trailing={row.change}
              onOpen={setEditingIssueId}
            />
          ))}
        </ul>
      );

    content = (
      <div className="flex flex-col gap-6 px-7 pt-5 pb-10">
        <CountedSection
          title="닫음"
          count={rows.closed.length}
        >
          {renderRows(rows.closed)}
        </CountedSection>
        <CountedSection
          title="진행"
          count={rows.progressed.length}
        >
          {renderRows(rows.progressed)}
        </CountedSection>
        <CountedSection
          title="새로 생김"
          count={rows.created.length}
        >
          {renderRows(rows.created)}
        </CountedSection>
        {isToday && (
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
                    onOpen={setEditingIssueId}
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
            savedText={memo.text}
            onTextChange={(text) => {
              memoDraftRef.current = { date, text };
            }}
          />
        </CountedSection>
      </div>
    );
  }

  // 창으로 돌아오면 오늘을 새로 잡음
  useEffect(() => {
    const refreshToday = () => setToday(dayjs().format('YYYY-MM-DD'));
    window.addEventListener('focus', refreshToday);
    return () => window.removeEventListener('focus', refreshToday);
  }, []);

  // 읽을 수 없거나 오늘보다 뒤인 날짜, 그리고 오늘 날짜가 주소에 남지 않게 함
  useEffect(() => {
    if (hasStaleDateParam) setSearchParams({}, { replace: true });
  }, [hasStaleDateParam, setSearchParams]);

  return (
    <>
      <TopBar title="오늘" />
      <PeriodToolbar
        label={`${viewedDay.format('M월 D일')} (${WEEKDAY_LABELS[viewedDay.day()]})`}
        previousLabel="← 어제"
        nextLabel="내일 →"
        isLatest={isToday}
        onPrevious={() => moveTo(viewedDay.subtract(1, 'day').format('YYYY-MM-DD'))}
        onNext={() => moveTo(viewedDay.add(1, 'day').format('YYYY-MM-DD'))}
        action={
          <Button
            disabled={!canCopy}
            onClick={() => void copyReport()}
          >
            마크다운 복사
          </Button>
        }
      />
      {content}
      <FormDialog
        open={editingIssueId !== null}
        onClose={() => setEditingIssueId(null)}
      >
        {editingIssueId !== null && (
          <EditIssueForm
            issueId={editingIssueId}
            onClose={() => setEditingIssueId(null)}
          />
        )}
      </FormDialog>
    </>
  );
}

function EmptyRow() {
  return <p className="text-faint text-control-md px-3.5 py-2">없음</p>;
}
