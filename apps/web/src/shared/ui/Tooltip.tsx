import { Tooltip as TooltipPrimitive } from 'radix-ui';
import type { ReactElement } from 'react';

// 마우스를 올리고 설명이 뜨기까지 기다리는 시간 (ms)
const OPEN_DELAY_MS = 300;

interface TooltipProps {
  content: string | undefined;
  children: ReactElement;
}

/**
 * 마우스를 올리거나 포커스가 가면 요소 위에 짧은 설명을 띄운다.
 *
 * - 설명은 요소 위 오른쪽 끝에 맞춰 띄운다
 * - 스크린 리더는 설명을 요소의 설명으로 읽는다
 * - 설명이 없으면 요소만 그린다
 *
 * @param props.content 띄울 설명 (없으면 띄우지 않음)
 * @param props.children 설명을 붙일 요소 (ref와 이벤트를 받는 요소 하나)
 */
export function Tooltip({ content, children }: TooltipProps) {
  if (content === undefined) return children;

  return (
    <TooltipPrimitive.Provider delayDuration={OPEN_DELAY_MS}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="top"
            align="end"
            sideOffset={6}
            className="bg-primary text-primary-fg rounded px-1.75 py-0.75 text-[11px] whitespace-nowrap"
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
