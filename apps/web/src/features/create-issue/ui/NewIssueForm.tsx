import { zodResolver } from '@hookform/resolvers/zod';
import { ISSUE_TITLE_MAX_LENGTH } from '@lokibench/shared/domain';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Dialog } from 'radix-ui';
import { type KeyboardEvent, useEffect, useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { issueMutations } from '@/entities/issue/api/mutation-options';
import { toIssueErrorMessage } from '@/entities/issue/lib/to-issue-error-message';
import { writeLastCreatedProjectId } from '@/entities/issue/model/last-created-project';
import { newIssueFormSchema, type NewIssueFormValues } from '@/entities/issue/model/schema';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { buildMilestoneOptions } from '@/entities/milestone/lib/build-milestone-options';
import { fromMilestoneKey, toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import { projectQueries } from '@/entities/project/api/query-options';
import { ProjectSelect } from '@/entities/project/ui/ProjectSelect';
import { blockHeldEnter, isSaveKey } from '@/shared/lib/keyboard';
import { Button } from '@/shared/ui/Button';
import { DatePicker } from '@/shared/ui/DatePicker';
import { FieldError } from '@/shared/ui/Field';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { notify } from '@/shared/ui/toast/notify';

interface NewIssueFormProps {
  projectId: number;
  milestoneId: number | null;
  onClose: () => void;
}

/**
 * 새 이슈의 프로젝트, 마일스톤, 제목, 마감을 받아 만든다.
 *
 * - 새 이슈는 늘 To do라 상태 칸이 없다
 * - 프로젝트를 바꾸면 마일스톤은 미지정으로 돌아간다
 * - 만들면 폼을 닫고 번호를 알린다. 실패하면 폼을 연 채 코드에 맞는 문구로 알린다
 *
 * @param props.projectId 처음 고른 프로젝트
 * @param props.milestoneId 처음 고른 마일스톤 (없으면 null)
 * @param props.onClose 폼을 닫을 때 부를 함수
 */
export function NewIssueForm({ projectId, milestoneId, onClose }: NewIssueFormProps) {
  const titleId = useId();
  const titleErrorId = useId();
  const today = new Date();

  const {
    register,
    control,
    handleSubmit,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(newIssueFormSchema),
    defaultValues: { projectId, milestoneId, title: '', due: null },
  });
  const selectedProjectId = useWatch({ control, name: 'projectId' });

  const { data: projects = [] } = useQuery(projectQueries.list());
  const { data: milestones = [] } = useQuery(milestoneQueries.list(selectedProjectId));
  const { mutateAsync: createIssue, isPending } = useMutation(issueMutations.create());

  const titleError = errors.title?.message;
  const hasTitleError = titleError !== undefined;

  const handleValidSubmit = async (values: NewIssueFormValues) => {
    try {
      const { number } = await createIssue(values);
      writeLastCreatedProjectId(values.projectId);
      onClose();
      notify.success(`#${number} 이슈를 만들었습니다.`);
    } catch (error) {
      // 거부 코드에 맞는 문구가 있으면 그 문구로 알리고 폼은 연 채 둠
      notify.error(
        toIssueErrorMessage({ error, fallback: '이슈를 만들지 못했습니다. 다시 시도해 주세요.' }),
      );
    }
  };

  // ⌘↵는 폼 어디서나, Enter만은 제목 칸에서 만듦
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (!isSaveKey({ event, enterFieldName: 'title' })) return;

    event.preventDefault();
    blockHeldEnter();
    if (!isPending) void handleSubmit(handleValidSubmit)();
  };

  // 다른 프로젝트의 마일스톤에 넣지 않게 마일스톤은 미지정으로 되돌림
  const handleProjectChange = (nextProjectId: number) => {
    setValue('projectId', nextProjectId);
    setValue('milestoneId', null);
  };

  // 바로 제목을 쓸 수 있게 처음 커서를 제목 칸에 둠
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
      <Dialog.Title className="text-[15px] font-semibold">새 이슈</Dialog.Title>

      {/* 프로젝트, 바꾸면 마일스톤은 미지정 */}
      <div className="flex flex-col gap-1">
        <span className="text-muted-fg text-xs">프로젝트</span>
        <ProjectSelect
          projects={projects}
          value={selectedProjectId}
          onChange={handleProjectChange}
        />
      </div>

      {/* 마일스톤, 미지정과 열린 마일스톤 */}
      <div className="flex flex-col gap-1">
        <span className="text-muted-fg text-xs">마일스톤</span>
        <Controller
          control={control}
          name="milestoneId"
          render={({ field: { value, onChange } }) => (
            <Select
              label="마일스톤"
              value={toMilestoneKey(value)}
              options={buildMilestoneOptions({ milestones, currentMilestoneId: value })}
              onChange={(next) => onChange(fromMilestoneKey(next))}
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
          placeholder="할 일을 한 줄로"
          aria-invalid={hasTitleError}
          aria-describedby={hasTitleError ? titleErrorId : undefined}
          {...register('title')}
        />
        <FieldError id={titleErrorId}>{titleError}</FieldError>
      </div>

      {/* 마감, 폭을 꽉 채움 */}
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
            />
          )}
        />
      </div>

      <div className="mt-2 flex items-center justify-end gap-2">
        <span className="text-muted-fg mr-auto text-[11px]">⌘↵ 만들기, ESC 닫기</span>
        <Button onClick={onClose}>취소</Button>
        <Button
          variant="primary"
          disabled={isPending}
          onClick={() => void handleSubmit(handleValidSubmit)()}
        >
          만들기
        </Button>
      </div>
    </form>
  );
}
