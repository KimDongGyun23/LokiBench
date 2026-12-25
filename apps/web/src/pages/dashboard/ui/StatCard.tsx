interface StatCardProps {
  label: string;
  value: string;
}

/**
 * 제목과 값만 있는 숫자 카드를 그린다.
 *
 * @param props.label 카드 제목
 * @param props.value 보일 값 (표기까지 마친 글자)
 */
export function StatCard({ label, value }: StatCardProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-surface border-border flex flex-col gap-1.5 rounded-xl border px-4.5 py-3.5"
    >
      <span className="text-muted-fg text-[11px]">{label}</span>
      <span className="text-[26px] leading-none font-bold tabular-nums">{value}</span>
    </div>
  );
}
