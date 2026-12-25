import { cn } from '@/shared/lib/cn';

interface IssueNumberProps {
  number: number;
  className?: string;
}

/**
 * 이슈 번호를 어디서나 같은 모양(#N, 고정폭 숫자)으로 그린다.
 *
 * @param props.number 이슈 번호
 * @param props.className 놓이는 자리의 색이나 크기
 */
export function IssueNumber({ number, className }: IssueNumberProps) {
  return <span className={cn('font-mono tabular-nums', className)}>#{number}</span>;
}
