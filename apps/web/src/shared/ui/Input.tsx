import type { ComponentProps } from 'react';

import { cn } from '@/shared/lib/cn';

import { type ControlSize, controlVariants } from './control-variants';

interface InputProps extends Omit<ComponentProps<'input'>, 'size'> {
  size?: ControlSize;
}

/**
 * 앱 전체에서 쓰는 공용 한 줄 입력칸을 그린다.
 *
 * - 가장 어두운 면에 테두리를 두고, 안내 글자(placeholder)는 흐린 회색으로 보인다
 * - 크기는 sm(28px), md(32px), lg(40px, 굵은 글자) 세 가지이고 기본은 md다
 * - 포커스하면 하늘색 테두리와 링이 생긴다
 * - aria-invalid면 코랄 테두리와 링으로 오류를 보여 준다
 * - disabled면 흐려지고 입력할 수 없다
 * - 기본 input의 size 속성(글자 수) 대신 크기 단계를 size로 받는다
 *
 * @param props.size sm 28px, md 32px, lg 40px
 */
export function Input({ className, size, ...props }: InputProps) {
  return (
    <input
      data-slot="input"
      className={cn(controlVariants({ size, className }))}
      {...props}
    />
  );
}
