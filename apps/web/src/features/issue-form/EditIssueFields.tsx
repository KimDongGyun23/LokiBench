import { zodResolver } from '@hookform/resolvers/zod';
import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import {
  CLOSED_ISSUE_STATUS,
  ISSUE_STATUSES,
  ISSUE_TITLE_MAX_LENGTH,
  REOPEN_ISSUE_STATUS,
} from '@lokibench/shared/values';
import { useMutation } from '@tanstack/react-query';
import { Dialog } from 'radix-ui';
import { type KeyboardEvent, useEffect, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { issueMutations } from '@/entities/issue/api/mutation-options';
import { ISSUE_ERROR_MESSAGES, ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import { editIssueFormSchema, type EditIssueFormValues } from '@/entities/issue/model/schema';
import { buildMilestoneOptions } from '@/entities/milestone/lib/build-milestone-options';
import { NO_MILESTONE_VALUE } from '@/entities/milestone/model/constant';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import { ApiError } from '@/shared/api/api-client';
import { isSaveKey } from '@/shared/lib/keyboard';
import { Button } from '@/shared/ui/Button';
import { DatePicker } from '@/shared/ui/DatePicker';
import { FieldError } from '@/shared/ui/Field';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { notify } from '@/shared/ui/toast/notify';

interface EditIssueFieldsProps {
  issue: Issue;
  project: Project | undefined;
  milestones: Milestone[];
  onClose: () => void;
}

/**
 * 받아 온 이슈로 수정 폼의 칸을 그리고 저장한다.
 *
 * - 끝난 이슈는 상태만 고칠 수 있고, 닫힌 마일스톤의 이슈는 상태도 잠기고 [닫기]만 있다
 * - 바뀐 것이 없으면 요청 없이 닫는다
 * - 칸 전부를 보내고 지금과 같은 칸은 서버가 무시한다 (두 탭에서 고치면 나중 저장이 이김)
 *
 * @param props.issue 서버에서 새로 받은 이슈
 * @param props.project 이슈의 프로젝트 (받기 전이면 없음)
 * @param props.milestones 이슈 프로젝트의 마일스톤 (잠김 판단에 씀)
 * @param props.onClose 폼을 닫을 때 부를 함수
 */
export function EditIssueFields({ issue, project, milestones, onClose }: EditIssueFieldsProps) {
  const titleId = useId();
  const titleErrorId = useId();
  const today = new Date();
  const { id: issueId, number, projectId, title, due, status, milestoneId } = issue;

  const {
    register,
    control,
    handleSubmit,
    setFocus,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(editIssueFormSchema),
    defaultValues: { title, due, status, milestoneId },
  });
  const { mutateAsync: updateIssue, isPending } = useMutation(issueMutations.update());

  // 끝난 이슈는 상태만 고칠 수 있고, 닫힌 마일스톤의 이슈는 상태까지 잠김
  const isDone = status === CLOSED_ISSUE_STATUS;
  const milestone = milestones.find(({ id }) => id === milestoneId);
  const isMilestoneClosed = milestone !== undefined && milestone.closedAt !== null;

  // 끝난 이슈는 다시 열기만 할 수 있어 To do와 지금 상태만 고를 수 있음
  const selectableStatuses = isDone
    ? ISSUE_STATUSES.filter((item) => item === status || item === REOPEN_ISSUE_STATUS)
    : ISSUE_STATUSES;

  const titleError = errors.title?.message;
  const hasTitleError = titleError !== undefined;

  const handleValidSubmit = async (values: EditIssueFormValues) => {
    // 바뀐 것이 없으면 요청 없이 닫음
    if (!isDirty) {
      onClose();
      return;
    }

    try {
      await updateIssue({ issueId, request: values });
      onClose();
      notify.success(`#${number} 이슈를 저장했습니다.`);
    } catch (error) {
      // 거부 코드에 맞는 문구가 있으면 그 문구로 알리고 폼은 연 채 둠
      const message = error instanceof ApiError ? ISSUE_ERROR_MESSAGES[error.code] : undefined;
      notify.error(message ?? '이슈를 저장하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  // ⌘↵는 폼 어디서나, Enter만은 제목 칸에서 저장 (잠긴 폼은 저장하지 않음)
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (isMilestoneClosed || !isSaveKey({ event, enterFieldName: 'title' })) return;

    event.preventDefault();
    if (!isPending) void handleSubmit(handleValidSubmit)();
  };

  // 바로 제목을 고칠 수 있게 처음 커서를 제목 칸에 둠
  useEffect(() => {
    setFocus('title');
  }, [setFocus]);

  return (
    <form
      noValidate
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
      className="flex flex-col gap-3.5"
    >
      {/* 머리줄: 프로젝트 색 점과 이름, 오른쪽 끝 번호 */}
      <Dialog.Title className="flex items-center justify-between gap-3 text-[13px] font-medium">
        <span className="flex min-w-0 items-center gap-2">
          {project && <ProjectColorDot color={project.color} />}
          <span className="truncate">{project?.name}</span>
        </span>{' '}
        <span className="text-muted-fg font-mono">#{number}</span>
      </Dialog.Title>

      {/* 마일스톤 */}
      <div className="flex flex-col gap-1">
        <span className="text-muted-fg text-xs">마일스톤</span>
        <Controller
          control={control}
          name="milestoneId"
          render={({ field: { value, onChange } }) => (
            <Select
              label="마일스톤"
              value={value === null ? NO_MILESTONE_VALUE : String(value)}
              options={buildMilestoneOptions({ milestones, currentMilestoneId: milestoneId })}
              onChange={(next) => onChange(next === NO_MILESTONE_VALUE ? null : Number(next))}
              disabled={isDone}
            />
          )}
        />
      </div>

      {/* 제목, 오류는 칸 아래 */}
      <div className="flex flex-col gap-1">
        <label
          htmlFor={titleId}
          className="text-muted-fg text-xs"
        >
          제목
        </label>
        <Input
          id={titleId}
          size="lg"
          maxLength={ISSUE_TITLE_MAX_LENGTH}
          disabled={isDone}
          aria-invalid={hasTitleError}
          aria-describedby={hasTitleError ? titleErrorId : undefined}
          {...register('title')}
        />
        <FieldError id={titleErrorId}>{titleError}</FieldError>
      </div>

      {/* 상태와 마감, 반 폭씩 */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-muted-fg text-xs">상태</span>
          <Controller
            control={control}
            name="status"
            render={({ field: { value, onChange } }) => (
              <Select
                label="상태"
                value={value}
                options={selectableStatuses.map((item) => ({
                  value: item,
                  label: ISSUE_STATUS_LABEL[item],
                }))}
                onChange={onChange}
                disabled={isMilestoneClosed}
              />
            )}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-fg text-xs">마감</span>
          <Controller
            control={control}
            name="due"
            render={({ field: { value, onChange } }) => (
              <DatePicker
                label="마감"
                value={value}
                onChange={onChange}
                today={today}
                disabled={isDone}
              />
            )}
          />
        </div>
      </div>

      {/* 닫힌 마일스톤의 이슈는 다시 열 수 없음 */}
      {isMilestoneClosed && (
        <p className="text-muted-fg text-xs leading-[1.6]">
          닫힌 마일스톤 "{milestone.title}"의 이슈라 다시 열 수 없습니다.{' '}
          <Link
            to={`/milestones?project=${projectId}`}
            onClick={onClose}
            className="text-fg underline underline-offset-2"
          >
            마일스톤 관리
          </Link>
          에서 먼저 재오픈해 주세요.
        </p>
      )}

      {/* 끝난 이슈는 To do로 바꿔 다시 엶 */}
      {isDone && !isMilestoneClosed && (
        <p className="text-muted-fg text-xs">To do로 바꾸면 다시 열립니다.</p>
      )}

      {isMilestoneClosed ? (
        <div className="mt-2 flex justify-end">
          <Button onClick={onClose}>닫기</Button>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-end gap-2">
          <span className="text-muted-fg mr-auto text-[11px]">⌘↵ 저장, ESC 닫기</span>
          <Button onClick={onClose}>취소</Button>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => void handleSubmit(handleValidSubmit)()}
          >
            저장
          </Button>
        </div>
      )}
    </form>
  );
}
