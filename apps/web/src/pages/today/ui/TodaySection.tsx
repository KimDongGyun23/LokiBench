import { type ReactNode, useId } from 'react';

interface TodaySectionProps {
  title: string;
  // 머리에 적을 항목 수 (메모처럼 세지 않는 섹션은 넘기지 않음)
  count?: number;
  children: ReactNode;
}

/**
 * 오늘 화면의 한 섹션. 이름과 개수를 머리에 적고 그 아래에 내용을 둔다.
 *
 * @param props.title 섹션 이름
 * @param props.count 항목 수
 * @param props.children 목록이나 입력칸
 */
export function TodaySection({ title, count, children }: TodaySectionProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-1.5"
    >
      <h2 className="text-muted-fg text-[11px] font-bold">
        <span id={titleId}>{title}</span>
        {count !== undefined && <span className="tabular-nums"> {count}</span>}
      </h2>
      {children}
    </section>
  );
}
