import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { buildDailyReportMarkdown } from '@/pages/today/model/build-daily-report-markdown';
import { readViewedDate } from '@/pages/today/model/read-viewed-date';
import { useTodayData } from '@/pages/today/model/useTodayData';
import { copyText } from '@/shared/lib/copy-text';
import { dayjs } from '@/shared/lib/dayjs';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PageNotice } from '@/shared/ui/PageNotice';
import { PeriodToolbar } from '@/shared/ui/PeriodToolbar';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';
import { TopBar } from '@/shared/ui/TopBar';

import { TodaySections } from './ui/TodaySections';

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
  const [today, setToday] = useState(() => dayjs().format('YYYY-MM-DD'));
  const date = readViewedDate({ value: dateParam, today: dayjs(today).toDate() });
  const isToday = date === today;
  const viewedDay = dayjs(date);

  const data = useTodayData({ date, today });
  const [editingIssueId, setEditingIssueId] = useState<number | null>(null);
  const memoDraftRef = useRef<{ date: string; text: string }>(null);

  // 오늘을 볼 때는 주소에 날짜를 두지 않음
  const moveTo = (nextDate: string, options?: { replace: boolean }) => {
    setSearchParams(nextDate === today ? {} : { [DATE_PARAM]: nextDate }, options);
  };

  const hasStaleDateParam = dateParam !== null && (dateParam !== date || isToday);

  const copyReport = async () => {
    if (data.status !== 'ready') return;

    const memoDraft = memoDraftRef.current;
    await copyText(
      buildDailyReportMarkdown({
        date,
        closed: data.rows.closed,
        progressed: data.rows.progressed,
        memo: memoDraft?.date === date ? memoDraft.text : data.savedMemo,
      }),
    );
  };

  let content: ReactNode;
  if (data.status === 'error') {
    content = (
      <PageNotice
        title="오늘을 불러오지 못했습니다"
        description="잠시 후 다시 시도해 주세요."
        action={
          <Button
            variant="primary"
            disabled={data.isRetrying}
            onClick={data.retry}
          >
            다시 시도
          </Button>
        }
      />
    );
  } else if (data.status === 'pending') {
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
    content = (
      <TodaySections
        date={date}
        rows={data.rows}
        dueRows={data.dueRows}
        savedMemo={data.savedMemo}
        onMemoChange={(text) => {
          memoDraftRef.current = { date, text };
        }}
        onOpenIssue={setEditingIssueId}
      />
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
            disabled={data.status !== 'ready'}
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
