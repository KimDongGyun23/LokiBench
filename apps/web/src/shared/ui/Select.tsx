import { Check, ChevronDown } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import { Fragment, type KeyboardEvent, type ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import { preventHeldPress } from '@/shared/lib/keyboard';

import { type ControlSize, controlVariants } from './control-variants';

// 드롭다운의 항목 하나
export interface SelectOption<T extends string> {
  value: T;
  label: string;
  // 이름 앞 표시 (프로젝트 색 점처럼 의미 있는 것만)
  leading?: ReactNode;
  disabled?: boolean;
  // 이 항목 앞에 구분선을 둠
  separatorBefore?: boolean;
}

interface SelectProps<T extends string> {
  // 스크린 리더가 읽는 이름
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  size?: ControlSize;
  disabled?: boolean;
  invalid?: boolean;
}

// 펼친 목록의 글자는 트리거 크기를 따름 (lg는 입력칸만 쓰므로 md와 같게 둠)
const OPTION_TEXT: Record<ControlSize, string> = {
  sm: 'text-control-sm',
  md: 'text-control-md',
  lg: 'text-control-md',
};

/**
 * 펼친 목록에서 ESC가 바깥(이슈 폼 등)까지 올라가지 않게 막는다.
 *
 * - 목록을 닫는 일은 radix가 먼저 해 두므로 여기서는 전달만 끊는다
 */
function stopEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') event.stopPropagation();
}

/**
 * 앱 전체에서 쓰는 드롭다운을 그린다.
 *
 * - 트리거는 입력칸과 같은 상자이고, 고른 값과 오른쪽 끝 화살표를 보여 준다 (펼치면 화살표가 위로)
 * - 펼친 목록은 트리거 아래 4px에 뜨고, 아래가 모자라면 위로 펼친다 (폭은 트리거 이상, 최소 160px)
 * - 고를 수 없는 항목은 회색이고, 눌러도 아무 일 없고, 키보드 이동에서 건너뛴다
 * - 글자 키로 그 글자로 시작하는 다음 항목으로 간다
 * - Enter와 Space는 누르고 있어도 한 번만 듣는다 (펼치고 고르기가 되풀이되지 않음)
 * - 펼친 동안 ESC는 목록만 닫고 바깥으로 보내지 않는다
 * - radix의 값은 문자열뿐이라 숫자 id는 부르는 쪽이 문자열로 바꿔 넘긴다
 *
 * @param props.label 스크린 리더가 읽는 이름
 * @param props.value 고른 값
 * @param props.options 항목 목록
 * @param props.onChange 다른 항목을 골랐을 때 부를 함수
 * @param props.size sm 28px 또는 md 32px (기본 md)
 * @param props.disabled 누를 수 없게 할지
 * @param props.invalid 오류 테두리를 보일지
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
  disabled,
  invalid,
}: SelectProps<T>) {
  const handleValueChange = (next: string) => {
    const option = options.find((candidate) => candidate.value === next);
    if (option) onChange(option.value);
  };

  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={handleValueChange}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        aria-label={label}
        aria-invalid={invalid || undefined}
        onKeyDown={preventHeldPress}
        className={cn(
          controlVariants({ size }),
          'group data-[state=open]:border-sky data-[state=open]:ring-ring flex cursor-pointer items-center gap-2 text-left data-[state=open]:ring-3',
        )}
      >
        <span className="flex min-w-0 flex-1 *:min-w-0">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="text-muted-fg size-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          onKeyDown={stopEscape}
          className="bg-raised z-50 max-h-[min(264px,var(--radix-select-content-available-height))] min-w-[max(var(--radix-select-trigger-width),160px)] overflow-hidden rounded-[10px] border border-[#3a3e41] shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.length === 0 && (
              <p className="text-faint p-2.5 text-center text-[12px]">고를 항목 없음</p>
            )}
            {options.map((option) => (
              <Fragment key={option.value}>
                {option.separatorBefore && (
                  <SelectPrimitive.Separator className="bg-border my-1 h-px" />
                )}
                <SelectPrimitive.Item
                  value={option.value}
                  disabled={option.disabled}
                  onKeyDown={preventHeldPress}
                  className={cn(
                    OPTION_TEXT[size],
                    'data-highlighted:bg-muted data-disabled:text-faint rounded-control-sm flex h-7.5 cursor-pointer items-center gap-2 pr-2.5 pl-2 whitespace-nowrap outline-none data-disabled:cursor-default',
                  )}
                >
                  <span className="flex size-3.5 shrink-0 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check className="size-3.5" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText>
                    <span className="flex min-w-0 items-center gap-2">
                      {option.leading}
                      <span className="truncate">{option.label}</span>
                    </span>
                  </SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              </Fragment>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
