import { Tooltip } from '@/shared/ui/Tooltip';

interface StatCardProps {
  label: string;
  value: string;
  // 값 아래에 적는 한 줄 (지난 기간의 값처럼 값을 견줄 글)
  hint?: string;
  // 아래 한 줄이 길어 잘릴 수 있을 때 툴팁으로 보일 전체 글자
  hintTooltip?: string;
}

/**
 * 제목과 값이 있는 숫자 카드를 그린다.
 *
 * - 아래 한 줄은 길면 말줄임한다
 * - 전체 글자를 넘기면 마우스를 올리거나 포커스가 갈 때 툴팁으로 보인다 (키보드로도 읽을 수 있게 포커스를 받음)
 *
 * @param props.label 카드 제목
 * @param props.value 보일 값 (표기까지 마친 글자)
 * @param props.hint 값 아래에 적는 한 줄
 * @param props.hintTooltip 아래 한 줄의 전체 글자
 */
export function StatCard({ label, value, hint, hintTooltip }: StatCardProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-surface border-border flex min-w-0 flex-col gap-1.5 rounded-xl border px-4.5 py-3.5"
    >
      <span className="text-muted-fg text-[11px]">{label}</span>
      <span className="text-[26px] leading-none font-bold tabular-nums">{value}</span>
      {hint !== undefined && (
        <Tooltip content={hintTooltip}>
          <span
            tabIndex={hintTooltip === undefined ? undefined : 0}
            className="text-faint focus-visible:ring-ring truncate rounded-sm text-[11px] tabular-nums outline-none focus-visible:ring-3"
          >
            {hint}
          </span>
        </Tooltip>
      )}
    </div>
  );
}
