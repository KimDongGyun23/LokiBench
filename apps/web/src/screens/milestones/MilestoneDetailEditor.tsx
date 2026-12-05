import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Issue,
  type Milestone,
  type Project,
  updateMilestoneRequestSchema,
} from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { MilestoneDateBox } from '@/domains/milestones/components/MilestoneDateBox';
import { MilestoneEditorFields } from '@/domains/milestones/components/MilestoneEditorFields';
import type { MilestoneFormValues } from '@/domains/milestones/milestone.types';
import { milestoneMutations } from '@/domains/milestones/mutation-options';
import { ProjectColorDot } from '@/domains/projects/ProjectColorDot';
import { ApiError } from '@/shared/api/api-client';
import { formatMonthDay, toDateOnly } from '@/shared/lib/date-format';
import { isSaveKey } from '@/shared/lib/keyboard';
import { useLeaveGuard } from '@/shared/lib/useLeaveGuard';
import { Button } from '@/shared/ui/Button';
import { LeaveConfirmDialog } from '@/shared/ui/LeaveConfirmDialog';
import { notify } from '@/shared/ui/toast/notify';

import { MilestoneIssueBox } from './MilestoneIssueBox';

interface MilestoneDetailEditorProps {
  milestone: Milestone;
  project: Project | undefined;
  issues: Issue[] | undefined;
  onEditEnd: () => void;
}

/**
 * 마일스톤 상세의 본문(왼쪽 글과 오른쪽 칸)을 수정으로 그린다.
 *
 * - 제목, 시작, 마감, 네 칸을 한꺼번에 고치고, 처음 그릴 때 커서는 제목 끝에 둔다
 * - 바뀐 것이 없으면 요청 없이 끝내고, [취소]는 묻지 않고 버린다
 * - ESC는 아무것도 하지 않는다 (긴 글을 실수로 잃지 않게)
 * - 바꾼 채 다른 화면으로 가려 하면 확인을 묻는다
 * - 오른쪽 칸의 시작과 마감은 날짜 선택으로 고치고, 생성과 닫은 날은 고칠 수 없다
 * - 오른쪽 칸은 왼쪽 글을 스크롤해도 제자리에 있고 화면 높이를 넘지 않는다 (넘치면 이슈 목록만 스크롤)
 * - 저장 요청 중에는 [저장]을 막아서 같은 요청이 두 번 가지 않는다
 *
 * @param props.milestone 고칠 마일스톤 (폼의 처음 값)
 * @param props.project 마일스톤의 프로젝트 (받기 전이면 없음)
 * @param props.issues 프로젝트의 이슈 전부 (받기 전이거나 받지 못했으면 없음)
 * @param props.onEditEnd 저장에 성공했거나 바뀐 것이 없거나 취소했을 때 부름
 */
export function MilestoneDetailEditor({
  milestone,
  project,
  issues,
  onEditEnd,
}: MilestoneDetailEditorProps) {
  const { id, createdAt, closedAt } = milestone;
  const closedLabel =
    closedAt === null
      ? undefined
      : formatMonthDay({ date: toDateOnly(new Date(closedAt)), today: new Date() });
  const { mutateAsync: updateMilestone, isPending: isSaving } = useMutation(
    milestoneMutations.update(),
  );

  // 지금 값에서 편집을 시작함 (폼에 없는 칸은 검사가 보내기 전에 버림)
  const form = useForm<MilestoneFormValues>({
    resolver: zodResolver(updateMilestoneRequestSchema),
    defaultValues: milestone,
  });
  const {
    handleSubmit,
    getFieldState,
    setError,
    setFocus,
    formState: { isDirty },
  } = form;

  const { dialogProps } = useLeaveGuard({ isDirty });

  const handleValidSubmit = async (values: MilestoneFormValues) => {
    // 바뀐 것이 없으면 요청 없이 보기로 (렌더 때 받은 isDirty는 같은 키 입력에서 달력이 고른 날짜를 놓쳐서 지금 상태를 읽음)
    const hasChanges = updateMilestoneRequestSchema
      .keyof()
      .options.some((name) => getFieldState(name).isDirty);
    if (!hasChanges) {
      onEditEnd();
      return;
    }

    try {
      await updateMilestone({ milestoneId: id, request: values });
    } catch (error) {
      // 같은 이름은 제목 칸 아래에 알리고 편집을 유지함
      const isTitleTaken = error instanceof ApiError && error.code === 'MILESTONE_TITLE_TAKEN';
      if (isTitleTaken) {
        setError('title', {
          message: `${project?.name ?? '이 프로젝트'}에 같은 이름의 마일스톤이 이미 있습니다.`,
        });
        return;
      }

      notify.error('마일스톤을 저장하지 못했습니다. 다시 시도해 주세요.');
      return;
    }

    onEditEnd();
    notify.success(`"${values.title}" 마일스톤을 저장했습니다.`);
  };

  const handleSave = () => {
    if (!isSaving) void handleSubmit(handleValidSubmit)();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (!isSaveKey({ event, enterFieldName: 'title' })) return;

    event.preventDefault();
    handleSave();
  };

  // 처음 그릴 때 커서를 제목에 둠 (값을 넣은 입력칸은 커서가 글 끝에 있음)
  useEffect(
    function focusTitle() {
      setFocus('title');
    },
    [setFocus],
  );

  return (
    <>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
          className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-8 px-7 pt-2.5 pb-10"
        >
          <div className="flex flex-col gap-5">
            {/* 닫힌 마일스톤은 머리 아래 회색 배너 */}
            {closedLabel && (
              <p className="bg-muted text-muted-fg rounded-lg px-3.5 py-2.5 text-xs">
                닫힌 마일스톤입니다 ({closedLabel} 닫음)
              </p>
            )}
            <MilestoneEditorFields placeholders="edit" />
          </div>

          <div className="sticky top-0 flex max-h-[calc(100dvh-7rem)] flex-col gap-3">
            {/* 프로젝트: 색 점과 이름 */}
            <div className="border-border flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
              <span className="text-muted-fg shrink-0">프로젝트</span>
              {project && (
                <span className="flex min-w-0 items-center gap-2">
                  <ProjectColorDot color={project.color} />
                  <span className="truncate">{project.name}</span>
                </span>
              )}
            </div>
            <MilestoneDateBox
              createdAt={new Date(createdAt)}
              closedAt={closedAt === null ? undefined : new Date(closedAt)}
            />
            <MilestoneIssueBox
              milestone={milestone}
              issues={issues}
            />

            <div className="mt-3 flex items-center justify-end gap-2">
              <span className="text-muted-fg mr-auto text-[11px]">⌘↵ 저장</span>
              <Button
                size="sm"
                onClick={onEditEnd}
              >
                취소
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={isSaving}
                onClick={handleSave}
              >
                저장
              </Button>
            </div>
          </div>
        </form>
      </FormProvider>
      <LeaveConfirmDialog {...dialogProps} />
    </>
  );
}
