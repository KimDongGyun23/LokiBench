import { useId } from 'react';

import type { Milestone } from '@/entities/milestone/model/types';
import { MilestoneDateText } from '@/entities/milestone/ui/MilestoneDateText';
import { dayjs } from '@/shared/lib/dayjs';

interface DateRowProps {
  label: string;
  date: string | null;
}

// 날짜 한 줄, 값이 없으면 회색 "없음"
function DateRow({ label, date }: DateRowProps) {
  return (
    <div className="flex min-h-6 items-center justify-between">
      <span className="text-muted-fg">{label}</span>
      <MilestoneDateText date={date} />
    </div>
  );
}

interface MilestoneDateSummaryProps {
  milestone: Milestone;
}

/**
 * 마일스톤 상세 오른쪽의 날짜 상자(생성, 시작, 마감, 닫음)를 보기로 그린다.
 *
 * - 시작이나 마감이 없으면 회색 "없음"이다
 * - 닫힌 마일스톤만 "닫음" 줄이 하나 더 있다
 *
 * @param props.milestone 날짜를 보일 마일스톤
 */
export function MilestoneDateSummary({ milestone }: MilestoneDateSummaryProps) {
  const headingId = useId();
  const { createdAt, startDate, due, closedAt } = milestone;

  return (
    <section
      aria-labelledby={headingId}
      className="border-border flex flex-col gap-1 rounded-lg border px-3 py-2 text-xs"
    >
      <h2
        id={headingId}
        className="sr-only"
      >
        날짜
      </h2>
      <DateRow
        label="생성"
        date={dayjs(createdAt).format('YYYY-MM-DD')}
      />
      <DateRow
        label="시작"
        date={startDate}
      />
      <DateRow
        label="마감"
        date={due}
      />
      {closedAt !== null && (
        <DateRow
          label="닫음"
          date={dayjs(closedAt).format('YYYY-MM-DD')}
        />
      )}
    </section>
  );
}
