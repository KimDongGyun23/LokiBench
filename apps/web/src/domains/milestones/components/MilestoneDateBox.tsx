import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import type { MilestoneFormValues } from '@/domains/milestones/milestone.types';
import { formatMonthDay, toDateOnly } from '@/shared/lib/date-format';
import { DatePicker } from '@/shared/ui/DatePicker';
import { FieldError } from '@/shared/ui/Field';

interface MilestoneDateBoxProps {
  createdAt: Date;
  closedAt?: Date;
}

/**
 * 마일스톤 편집 화면 오른쪽의 날짜 상자(생성, 시작, 마감)를 그린다.
 *
 * - 생성은 고칠 수 없는 회색 글자이고, 오늘이면 "(오늘)"을 붙인다
 * - 날짜 순서 오류는 시작 칸 아래에 보인다
 * - 시작과 마감은 감싼 FormProvider의 폼에 이어진다
 * - 닫힌 마일스톤은 고칠 수 없는 "닫음" 줄이 하나 더 있다
 *
 * @param props.createdAt 만든 날 (새로 만들면 오늘)
 * @param props.closedAt 닫은 날 (열린 마일스톤이면 없음)
 */
export function MilestoneDateBox({ createdAt, closedAt }: MilestoneDateBoxProps) {
  const startErrorId = useId();
  const today = new Date();

  const {
    control,
    formState: { errors },
  } = useFormContext<MilestoneFormValues>();
  const startError = errors.startDate?.message;
  const hasStartError = startError !== undefined;

  const createdDate = toDateOnly(createdAt);
  const isCreatedToday = createdDate === toDateOnly(today);
  const createdLabel = formatMonthDay({ date: createdDate, today });

  return (
    <div className="border-border flex flex-col gap-1 rounded-lg border px-3 py-2 text-xs">
      {/* 생성, 고칠 수 없음 */}
      <div className="flex min-h-6 items-center justify-between">
        <span className="text-muted-fg">생성</span>
        <span className="text-faint tabular-nums">
          {isCreatedToday ? `${createdLabel} (오늘)` : createdLabel}
        </span>
      </div>

      {/* 시작, 날짜 순서 오류는 이 칸 아래 */}
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="text-muted-fg shrink-0">시작</span>
        <div className="w-32">
          <Controller
            control={control}
            name="startDate"
            render={({ field: { value, onChange } }) => (
              <DatePicker
                label="시작"
                size="sm"
                value={value}
                onChange={onChange}
                today={today}
                invalid={hasStartError}
                describedBy={hasStartError ? startErrorId : undefined}
              />
            )}
          />
        </div>
      </div>
      <FieldError
        id={startErrorId}
        className="mt-0 text-right"
      >
        {startError}
      </FieldError>

      {/* 마감 */}
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="text-muted-fg shrink-0">마감</span>
        <div className="w-32">
          <Controller
            control={control}
            name="due"
            render={({ field: { value, onChange } }) => (
              <DatePicker
                label="마감"
                size="sm"
                value={value}
                onChange={onChange}
                today={today}
              />
            )}
          />
        </div>
      </div>

      {/* 닫음, 닫힌 마일스톤만 있고 고칠 수 없음 */}
      {closedAt && (
        <div className="flex min-h-6 items-center justify-between">
          <span className="text-muted-fg">닫음</span>
          <span className="text-faint tabular-nums">
            {formatMonthDay({ date: toDateOnly(closedAt), today })}
          </span>
        </div>
      )}
    </div>
  );
}
