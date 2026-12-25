interface StatCardProps {
  label: string;
  value: string;
  // 값 아래에 적는 한 줄 (지난 기간의 값처럼 값을 견줄 글)
  hint?: string;
}

/**
 * 제목과 값이 있는 숫자 카드를 그린다.
 *
 * - 아래 한 줄은 길면 말줄임하고 전체 글자를 툴팁으로 보인다
 *
 * @param props.label 카드 제목
 * @param props.value 보일 값 (표기까지 마친 글자)
 * @param props.hint 값 아래에 적는 한 줄
 */
export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-surface border-border flex min-w-0 flex-col gap-1.5 rounded-xl border px-4.5 py-3.5"
    >
      <span className="text-muted-fg text-[11px]">{label}</span>
      <span className="text-[26px] leading-none font-bold tabular-nums">{value}</span>
      {hint !== undefined && (
        <span
          title={hint}
          className="text-faint truncate text-[11px] tabular-nums"
        >
          {hint}
        </span>
      )}
    </div>
  );
}
