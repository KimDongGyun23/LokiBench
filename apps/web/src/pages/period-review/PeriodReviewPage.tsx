import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { buildPeriodReportMarkdown } from '@/pages/period-review/model/build-period-report-markdown';
import {
  readReviewPeriod,
  type ReviewPeriod,
  type ReviewUnit,
  shiftReviewPeriod,
} from '@/pages/period-review/model/review-period';
import { usePeriodReviewData } from '@/pages/period-review/model/usePeriodReviewData';
import { copyText } from '@/shared/lib/copy-text';
import { Button } from '@/shared/ui/Button';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PageNotice } from '@/shared/ui/PageNotice';
import { PeriodToolbar } from '@/shared/ui/PeriodToolbar';
import { Skeleton, SkeletonBar } from '@/shared/ui/Skeleton';
import { TopBar } from '@/shared/ui/TopBar';

import { PeriodReviewSections } from './ui/PeriodReviewSections';

// 주소에서 보는 기간을 담는 이름
const DATE_PARAM = 'date';

// 단위마다 다른 화면 글자
interface UnitCopy {
  title: string;
  previousLabel: string;
  nextLabel: string;
  // 바로 앞 기간을 부르는 이름
  previousName: string;
  loadingLabel: string;
  failureTitle: string;
}

const UNIT_COPY: Record<ReviewUnit, UnitCopy> = {
  week: {
    title: '주간',
    previousLabel: '← 지난주',
    nextLabel: '다음주 →',
    previousName: '지난주',
    loadingLabel: '주간 불러오는 중',
    failureTitle: '주간을 불러오지 못했습니다',
  },
  month: {
    title: '월간',
    previousLabel: '← 지난달',
    nextLabel: '다음달 →',
    previousName: '지난달',
    loadingLabel: '월간 불러오는 중',
    failureTitle: '월간을 불러오지 못했습니다',
  },
};

interface PeriodReviewPageProps {
  unit: ReviewUnit;
}

/**
 * 주간, 월간 화면. 한 주나 한 달 동안 닫은 이슈와 숫자를 바로 앞 기간과 견주어 보인다.
 *
 * - 보는 기간은 주소에 그 기간의 첫날로 두고, 없으면 지금 기간이다. 볼 수 없는 날짜와 지금 기간의 날짜는 주소에서 지운다
 * - 숫자와 목록은 이미 받은 이슈, 마일스톤 목록으로 세어서 기간을 옮겨도 새로 받지 않는다
 * - 7일 이상 멈춘 이슈는 지금 기준이라 주간의 이번 주에만 보인다
 * - [마크다운 복사]는 보는 기간의 숫자와 닫은 이슈를 보고 글로 클립보드에 넣는다
 * - 하나라도 받지 못하면 안내와 [다시 시도]를 보이고, 기간 이동은 남겨 둔다
 *
 * @param props.unit 돌아볼 기간의 단위
 */
export function PeriodReviewPage({ unit }: PeriodReviewPageProps) {
  const copy = UNIT_COPY[unit];
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get(DATE_PARAM);
  // 지금은 화면을 열 때와 창으로 돌아올 때만 잡음 (아래 effect)
  const [now, setNow] = useState(() => new Date());
  // 집계를 다시 세지 않도록 주소나 지금이 바뀔 때만 기간을 새로 만듦
  const { period, previousPeriod, latestStart } = useMemo(() => {
    const viewedPeriod = readReviewPeriod({ unit, value: dateParam, today: now });
    return {
      period: viewedPeriod,
      previousPeriod: shiftReviewPeriod({ unit, period: viewedPeriod, step: -1, today: now }),
      latestStart: readReviewPeriod({ unit, value: null, today: now }).start,
    };
  }, [unit, dateParam, now]);
  const isLatest = period.start === latestStart;

  const data = usePeriodReviewData({
    period,
    previousPeriod,
    stalledAt: unit === 'week' && isLatest ? now : null,
  });
  const [editingIssueId, setEditingIssueId] = useState<number | null>(null);

  // 지금 기간을 볼 때는 주소에 날짜를 두지 않음
  const moveTo = ({ start }: ReviewPeriod) => {
    setSearchParams(start === latestStart ? {} : { [DATE_PARAM]: start });
  };

  const hasStaleDateParam = dateParam !== null && (dateParam !== period.start || isLatest);

  let content: ReactNode;
  if (data.status === 'error') {
    content = (
      <PageNotice
        title={copy.failureTitle}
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
        label={copy.loadingLabel}
        className="flex flex-col gap-6 px-7 pt-5"
      >
        <SkeletonBar className="h-21 rounded-xl" />
        <SkeletonBar className="h-16 rounded-[10px]" />
        <SkeletonBar className="h-16 rounded-[10px]" />
      </Skeleton>
    );
  } else {
    content = (
      <PeriodReviewSections
        unit={unit}
        summary={data.summary}
        previous={data.previous}
        previousName={copy.previousName}
        stalledRows={data.stalledRows}
        today={now}
        onOpenIssue={setEditingIssueId}
      />
    );
  }

  // 창으로 돌아오면 지금을 새로 잡음
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    window.addEventListener('focus', refreshNow);
    return () => window.removeEventListener('focus', refreshNow);
  }, []);

  // 주소에는 그 기간의 첫날만 두고, 볼 수 없는 날짜와 지금 기간의 날짜는 남기지 않음
  useEffect(() => {
    if (!hasStaleDateParam) return;
    setSearchParams(isLatest ? {} : { [DATE_PARAM]: period.start }, { replace: true });
  }, [hasStaleDateParam, isLatest, period.start, setSearchParams]);

  return (
    <>
      <TopBar title={copy.title} />
      <PeriodToolbar
        label={period.label}
        previousLabel={copy.previousLabel}
        nextLabel={copy.nextLabel}
        isLatest={isLatest}
        onPrevious={() => moveTo(previousPeriod)}
        onNext={() => moveTo(shiftReviewPeriod({ unit, period, step: 1, today: now }))}
        action={
          <Button
            disabled={data.status !== 'ready'}
            onClick={() => {
              if (data.status === 'ready') {
                void copyText(buildPeriodReportMarkdown({ unit, period, summary: data.summary }));
              }
            }}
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
