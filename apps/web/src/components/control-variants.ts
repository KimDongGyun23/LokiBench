import { cva } from 'class-variance-authority';

// 입력칸, 드롭다운, 날짜가 함께 쓰는 크기 체계
export type ControlSize = 'sm' | 'md' | 'lg';

// 입력칸, 드롭다운, 날짜가 함께 쓰는 상자 모양 (가장 어두운 면, 포커스 하늘색, 오류 코랄)
export const controlVariants = cva(
  'border-border bg-canvas text-fg placeholder:text-faint focus-visible:border-sky focus-visible:ring-ring aria-invalid:border-coral aria-invalid:ring-ring-error w-full min-w-0 border transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-3',
  {
    variants: {
      size: {
        sm: 'h-control-sm rounded-control-sm text-control-sm px-2',
        md: 'h-control-md rounded-control-md text-control-md px-2.5',
        lg: 'h-control-lg rounded-control-md text-control-lg px-2.5 font-semibold',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);
