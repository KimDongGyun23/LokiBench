import { MILESTONE_TEXT_MAX_LENGTH, MILESTONE_TITLE_MAX_LENGTH } from '@lokibench/shared/values';
import { type ComponentProps, useId } from 'react';
import { useFormContext } from 'react-hook-form';

import type { MilestoneFormValues } from '@/domains/milestones/milestone.types';
import { cn } from '@/shared/lib/cn';
import { FieldError } from '@/shared/ui/Field';
import { Input } from '@/shared/ui/Input';

// 칸마다 비어 있을 때 보일 회색 안내
interface FieldPlaceholders {
  title?: string;
  background?: string;
  solution?: string;
  expectedEffect?: string;
  memo?: string;
}

// 새로 만들 때만 무엇을 쓸지 안내하고, 편집은 쓴 내용이 있어 비워 둠
const PLACEHOLDERS: Record<'new' | 'edit', FieldPlaceholders> = {
  new: {
    title: '예: 12월 버그 수정',
    background: '- 왜 필요한지',
    solution: '- 어떻게 풀지',
    expectedEffect: '- 무엇이 좋아지는지',
    memo: '진행하면서 남길 기록 (마크다운)',
  },
  edit: {},
};

/**
 * 마크다운 원문을 쓰는 여러 줄 입력칸을 그린다.
 *
 * - 고정폭 글꼴이고, 폭은 고정, 높이는 내용만큼 늘어난다
 */
function MarkdownTextarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      maxLength={MILESTONE_TEXT_MAX_LENGTH}
      className={cn(
        'border-border bg-canvas text-fg placeholder:text-faint focus-visible:border-sky focus-visible:ring-ring rounded-control-md field-sizing-content min-h-15 w-full resize-none border px-2.5 py-2 font-mono text-xs leading-[1.75] transition-colors outline-none focus-visible:ring-3',
        className,
      )}
      {...props}
    />
  );
}

interface MilestoneEditorFieldsProps {
  placeholders: 'new' | 'edit';
}

/**
 * 마일스톤 편집 화면의 왼쪽 칸(제목, 개요 세 칸, 메모)을 그린다.
 *
 * - 제목 오류는 제목 칸 아래에 보인다
 * - 칸은 감싼 FormProvider의 폼에 이어진다
 *
 * @param props.placeholders new면 무엇을 쓸지 회색 안내를 보이고, edit면 보이지 않음
 */
export function MilestoneEditorFields({ placeholders }: MilestoneEditorFieldsProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const titleErrorId = `${id}-title-error`;
  const backgroundId = `${id}-background`;
  const solutionId = `${id}-solution`;
  const expectedEffectId = `${id}-expected-effect`;
  const memoId = `${id}-memo`;

  const {
    register,
    formState: { errors },
  } = useFormContext<MilestoneFormValues>();
  const titleError = errors.title?.message;
  const hasTitleError = titleError !== undefined;
  const placeholder = PLACEHOLDERS[placeholders];

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {/* 제목, 오류는 칸 아래 */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={titleId}
          className="text-[13.5px] font-bold"
        >
          제목
        </label>
        <div className="pl-3.5">
          <Input
            id={titleId}
            size="lg"
            maxLength={MILESTONE_TITLE_MAX_LENGTH}
            placeholder={placeholder.title}
            aria-invalid={hasTitleError}
            aria-describedby={hasTitleError ? titleErrorId : undefined}
            {...register('title')}
          />
          <FieldError id={titleErrorId}>{titleError}</FieldError>
        </div>
      </div>

      {/* 개요 세 칸 */}
      <div className="mt-2 text-[13.5px] font-bold">개요</div>
      <div className="flex flex-col gap-1.25 pl-3.5">
        <label
          htmlFor={backgroundId}
          className="text-muted-fg text-xs font-semibold"
        >
          배경
        </label>
        <MarkdownTextarea
          id={backgroundId}
          placeholder={placeholder.background}
          {...register('background')}
        />
      </div>
      <div className="flex flex-col gap-1.25 pl-3.5">
        <label
          htmlFor={solutionId}
          className="text-muted-fg text-xs font-semibold"
        >
          해결방안
        </label>
        <MarkdownTextarea
          id={solutionId}
          placeholder={placeholder.solution}
          {...register('solution')}
        />
      </div>
      <div className="flex flex-col gap-1.25 pl-3.5">
        <label
          htmlFor={expectedEffectId}
          className="text-muted-fg text-xs font-semibold"
        >
          기대효과
        </label>
        <MarkdownTextarea
          id={expectedEffectId}
          placeholder={placeholder.expectedEffect}
          {...register('expectedEffect')}
        />
      </div>

      {/* 메모 */}
      <label
        htmlFor={memoId}
        className="mt-2 text-[13.5px] font-bold"
      >
        메모
      </label>
      <div className="pl-3.5">
        <MarkdownTextarea
          id={memoId}
          placeholder={placeholder.memo}
          className="min-h-22.5"
          {...register('memo')}
        />
      </div>
    </div>
  );
}
