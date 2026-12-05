import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover } from 'radix-ui';
import { type KeyboardEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { cn } from '@/shared/lib/cn';
import { formatMonthDay, toDateOnly, toDateParts } from '@/shared/lib/date-format';

import { type ControlSize, controlVariants } from './control-variants';

// 달력은 6주 고정이라 달마다 높이가 바뀌지 않음
const CALENDAR_CELLS = 42;

// 일요일 시작
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 키보드로 옮길 날 수 (주의 처음과 끝, 한 달은 따로 셈)
const DAY_STEP: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

// 달력이 보여 주는 달 (month는 0이 1월)
interface ViewMonth {
  year: number;
  month: number;
}

interface DatePickerProps {
  // 스크린 리더가 읽는 이름이자 달력 창의 이름
  label: string;
  // 날짜 문자열 (YYYY-MM-DD), 없으면 null
  value: string | null;
  onChange: (value: string | null) => void;
  // 오늘 (테스트가 정할 수 있게 받음)
  today: Date;
  size?: ControlSize;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * 날짜 문자열을 로컬 자정의 Date로 바꾼다.
 */
function toLocalDate(date: string): Date {
  const { year, month, day } = toDateParts(date);
  return new Date(year, month - 1, day);
}

/**
 * 날짜를 주어진 날 수만큼 옮긴다.
 */
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * 날짜를 주어진 달 수만큼 옮긴다. (옮긴 달에 그 날이 없으면 그 달의 마지막 날)
 */
function addMonths(date: Date, months: number): Date {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
}

/**
 * 키보드 이동 뒤의 날짜를 정한다. 다루지 않는 키면 null이다.
 */
function moveByKey(date: Date, key: string): Date | null {
  const step = DAY_STEP[key];
  if (step !== undefined) return addDays(date, step);
  if (key === 'PageUp') return addMonths(date, -1);
  if (key === 'PageDown') return addMonths(date, 1);
  if (key === 'Home') return addDays(date, -date.getDay());
  if (key === 'End') return addDays(date, 6 - date.getDay());
  return null;
}

/**
 * 달력에 그릴 42칸의 날짜를 만든다. 첫 칸은 그 달 1일이 있는 주의 일요일이다.
 */
function buildMonthGrid({ year, month }: ViewMonth): Date[] {
  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  return Array.from({ length: CALENDAR_CELLS }, (_, index) => addDays(start, index));
}

/**
 * 날짜가 든 달을 돌려준다.
 */
function toViewMonth(date: Date): ViewMonth {
  return { year: date.getFullYear(), month: date.getMonth() };
}

/**
 * 앱 전체에서 쓰는 날짜 선택을 그린다.
 *
 * - 트리거는 입력칸과 같은 상자이고, 값은 M/D(올해가 아니면 YYYY/M/D), 없으면 회색 "없음"이다
 * - 직접 타이핑하는 입력은 없고 달력에서만 고른다
 * - 달력은 일요일 시작 6주 고정이고, 다른 달 날짜는 회색이지만 눌러서 고를 수 있다
 * - 열 때 값이 있으면 그 달, 없으면 오늘이 있는 달을 보여 준다
 * - 키보드: 방향키는 하루와 한 주, PageUp PageDown은 한 달, Home End는 주의 처음과 끝, Enter는 고름, Backspace는 지움
 * - 펼친 동안 ESC는 달력만 닫고 바깥으로 보내지 않는다
 * - 시작과 마감의 순서 같은 범위 검사는 하지 않는다 (저장할 때 화면이 검사함)
 *
 * @param props.label 스크린 리더가 읽는 이름이자 달력 창의 이름
 * @param props.value 날짜 문자열 (YYYY-MM-DD), 없으면 null
 * @param props.onChange 날짜를 고르거나 지웠을 때 부를 함수
 * @param props.today 오늘 (오늘 표시, [오늘], 올해 판단에 씀)
 * @param props.size sm 28px 또는 md 32px (기본 md)
 * @param props.disabled 누를 수 없게 할지
 * @param props.invalid 오류 테두리를 보일지
 * @param props.describedBy 트리거의 설명으로 읽을 요소의 id
 */
export function DatePicker({
  label,
  value,
  onChange,
  today,
  size = 'md',
  disabled,
  invalid,
  describedBy,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<ViewMonth>(() => toViewMonth(today));

  // 키보드 위치 (Tab으로 들어오면 이 날에 포커스가 감)
  const [active, setActive] = useState<Date>(today);
  const gridRef = useRef<HTMLDivElement>(null);

  const todayKey = toDateOnly(today);
  const activeKey = toDateOnly(active);

  // 그 날의 칸으로 포커스를 옮김
  const focusDay = (key: string) => {
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${key}"]`)?.focus();
  };

  // 열 때는 값이 있으면 그 달, 없으면 오늘의 달에서 시작함
  const handleOpenChange = (open: boolean) => {
    if (open) {
      const start = value === null ? today : toLocalDate(value);
      setActive(start);
      setView(toViewMonth(start));
    }
    setIsOpen(open);
  };

  // 날짜를 고르거나 지우고 닫음
  const choose = (next: string | null) => {
    onChange(next);
    setIsOpen(false);
  };

  // 이전 달, 다음 달로 넘김 (키보드 위치는 그대로 둠)
  const shiftView = (months: number) => {
    setView(({ year, month }) => toViewMonth(new Date(year, month + months, 1)));
  };

  // 달력 안의 키를 처리함
  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      choose(activeKey);
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      choose(null);
      return;
    }

    const next = moveByKey(active, event.key);

    // 달력이 다루지 않는 키는 그대로 둠
    if (!next) return;

    event.preventDefault();

    // 다른 달로 넘어가면 그 칸이 그려진 뒤에야 포커스를 줄 수 있으므로 바로 그림
    flushSync(() => {
      setActive(next);
      setView(toViewMonth(next));
    });
    focusDay(toDateOnly(next));
  };

  // 펼친 동안 ESC가 바깥(이슈 폼 등)까지 올라가지 않게 막음 (닫는 일은 radix가 먼저 함)
  const handleContentKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') event.stopPropagation();
  };

  const days = buildMonthGrid(view);
  // 키보드 위치가 보이는 달에 없으면 그 달 1일로 들어오게 함
  const isActiveVisible = days.some((day) => toDateOnly(day) === activeKey);
  const tabStopKey = isActiveVisible ? activeKey : toDateOnly(new Date(view.year, view.month, 1));

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <Popover.Trigger
        disabled={disabled}
        aria-label={`${label} ${value === null ? '없음' : formatMonthDay({ date: value, today })}`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          controlVariants({ size }),
          'data-[state=open]:border-sky data-[state=open]:ring-ring flex cursor-pointer items-center gap-2 text-left data-[state=open]:ring-3',
        )}
      >
        <span className={cn('flex-1 truncate tabular-nums', value === null && 'text-faint')}>
          {value === null ? '없음' : formatMonthDay({ date: value, today })}
        </span>
        <CalendarDays className="text-muted-fg size-3.5 shrink-0" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            // radix는 첫 버튼(이전 달)에 포커스를 주므로 키보드 위치의 날로 바꿈
            event.preventDefault();
            focusDay(activeKey);
          }}
          onKeyDown={handleContentKeyDown}
          className="bg-raised z-50 w-63 rounded-[10px] border border-[#3a3e41] p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <button
              type="button"
              aria-label="이전 달"
              onClick={() => shiftView(-1)}
              className="text-muted-fg hover:bg-muted rounded-control-sm grid size-7 cursor-pointer place-items-center"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <b className="text-[13px] font-semibold">
              {view.year}년 {view.month + 1}월
            </b>
            <button
              type="button"
              aria-label="다음 달"
              onClick={() => shiftView(1)}
              className="text-muted-fg hover:bg-muted rounded-control-sm grid size-7 cursor-pointer place-items-center"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>

          <div
            aria-hidden
            className="grid grid-cols-7 gap-0.5"
          >
            {WEEKDAYS.map((weekday) => (
              <span
                key={weekday}
                className="text-faint h-5.5 text-center text-[10.5px] leading-5.5"
              >
                {weekday}
              </span>
            ))}
          </div>

          <div
            ref={gridRef}
            onKeyDown={handleGridKeyDown}
            className="grid grid-cols-7 gap-0.5"
          >
            {days.map((day) => {
              const key = toDateOnly(day);
              const isSelected = key === value;
              const isOutside = day.getMonth() !== view.month;

              return (
                <button
                  key={key}
                  type="button"
                  data-date={key}
                  tabIndex={key === tabStopKey ? 0 : -1}
                  aria-label={`${day.getFullYear()}년 ${day.getMonth() + 1}월 ${day.getDate()}일`}
                  aria-pressed={isSelected}
                  aria-current={key === todayKey ? 'date' : undefined}
                  onClick={() => choose(key)}
                  onFocus={() => setActive(day)}
                  className={cn(
                    'hover:bg-muted focus-visible:bg-muted rounded-control-sm grid h-7.5 cursor-pointer place-items-center text-[13px] tabular-nums outline-none',
                    isOutside && 'text-faint',
                    key === todayKey && 'shadow-[inset_0_0_0_1px_var(--faint)]',
                    isSelected &&
                      'bg-primary text-primary-fg hover:bg-primary focus-visible:bg-primary font-semibold',
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="border-border text-muted-fg mt-2 flex justify-between border-t pt-2 text-[12px]">
            <button
              type="button"
              onClick={() => choose(null)}
              className="hover:text-fg rounded-control-sm cursor-pointer px-1.5 py-1"
            >
              지우기
            </button>
            <button
              type="button"
              onClick={() => choose(todayKey)}
              className="hover:text-fg rounded-control-sm cursor-pointer px-1.5 py-1"
            >
              오늘
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
