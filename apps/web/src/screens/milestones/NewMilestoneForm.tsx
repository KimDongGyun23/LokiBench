import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Milestone,
  type Project,
  updateMilestoneRequestSchema,
} from '@lokibench/shared/contracts';
import { useMutation } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { Button } from '@/components/Button';
import { LeaveConfirmDialog } from '@/components/LeaveConfirmDialog';
import { notify } from '@/components/toast/notify';
import { MilestoneDateBox } from '@/domains/milestones/components/MilestoneDateBox';
import { MilestoneEditorFields } from '@/domains/milestones/components/MilestoneEditorFields';
import { DEFAULT_MILESTONE_FORM_VALUES } from '@/domains/milestones/milestone.constant';
import type { MilestoneFormValues } from '@/domains/milestones/milestone.types';
import { milestoneMutations } from '@/domains/milestones/mutation-options';
import { ProjectSelect } from '@/domains/projects/components/ProjectSelect';
import { useLeaveGuard } from '@/hooks/useLeaveGuard';
import { ApiError } from '@/lib/api-client';
import { isSaveKey } from '@/lib/keyboard';

// 제목이 비었을 때 제목 칸 아래에 보일 문구
const EMPTY_TITLE_MESSAGE = '제목을 입력해 주세요.';

// 폼 검사 (제목은 길이 제한이 입력칸에 걸려 있어 비었을 때만 짧은 글자 오류가 남)
const resolver = zodResolver(updateMilestoneRequestSchema, {
  error: (issue) => (issue.code === 'too_small' ? EMPTY_TITLE_MESSAGE : undefined),
});

interface NewMilestoneFormProps {
  projects: Project[];
  project: Project;
  onProjectChange: (projectId: number) => void;
}

/**
 * 새 마일스톤의 칸을 받아 만든다.
 *
 * - 검사는 [만들기], ⌘↵, 제목 칸 Enter 때만 하고, ESC는 아무것도 하지 않는다
 * - 같은 이름은 서버가 거부하면 제목 칸 아래에 알린다 (화면이 목록으로 미리 검사하지 않음)
 * - 만들면 상세로 가고, 뒤로 가기가 이 화면으로 돌아오지 않게 기록을 바꿔치기한다
 * - 프로젝트를 뺀 칸에 쓴 내용이 있으면 떠날 때 확인을 묻는다 ([취소], 만들기 성공은 묻지 않음)
 *
 * @param props.projects 고를 수 있는 프로젝트
 * @param props.project 지금 고른 프로젝트
 * @param props.onProjectChange 다른 프로젝트를 골랐을 때 부를 함수
 */
export function NewMilestoneForm({ projects, project, onProjectChange }: NewMilestoneFormProps) {
  const navigate = useNavigate();
  const { mutate: createMilestone, isPending } = useMutation(milestoneMutations.create());

  const form = useForm<MilestoneFormValues>({
    resolver,
    defaultValues: DEFAULT_MILESTONE_FORM_VALUES,
  });
  const {
    handleSubmit,
    setError,
    setFocus,
    formState: { isDirty },
  } = form;

  const { dialogProps, allowNextNavigation } = useLeaveGuard({ isDirty });

  const handleValidSubmit = (values: MilestoneFormValues) => {
    // 같은 이름 오류에 실을 프로젝트 (만드는 사이 바꿔도 보낸 프로젝트로 알림)
    const { id: projectId, name: projectName } = project;

    const handleCreateSuccess = ({ id, title }: Milestone) => {
      allowNextNavigation();
      void navigate(`/milestones/${id}`, { replace: true });
      notify.success(`"${title}" 마일스톤을 만들었습니다.`);
    };

    const handleCreateError = (error: Error) => {
      const isTitleTaken = error instanceof ApiError && error.code === 'MILESTONE_TITLE_TAKEN';
      if (isTitleTaken) {
        setError('title', { message: `${projectName}에 같은 이름의 마일스톤이 이미 있습니다.` });
        return;
      }

      notify.error('마일스톤을 만들지 못했습니다. 다시 시도해 주세요.');
    };

    createMilestone(
      { projectId, ...values },
      { onSuccess: handleCreateSuccess, onError: handleCreateError },
    );
  };

  // ⌘↵는 폼 어디서나, Enter만은 제목 칸에서 만듦
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (!isSaveKey({ event, enterFieldName: 'title' })) return;

    event.preventDefault();
    if (!isPending) void handleSubmit(handleValidSubmit)();
  };

  // 버리려고 누른 것이라 묻지 않고 마일스톤 관리로 감
  const handleCancel = () => {
    allowNextNavigation();
    void navigate(`/milestones?project=${project.id}`);
  };

  // 프로젝트만 바꾸는 것은 같은 화면이라 묻지 않음
  const handleProjectChange = (projectId: number) => {
    allowNextNavigation();
    onProjectChange(projectId);
  };

  // 바로 제목을 쓸 수 있게 처음 커서를 제목 칸에 둠
  useEffect(() => {
    setFocus('title');
  }, [setFocus]);

  return (
    <>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
          className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-8 px-7 pt-2.5 pb-10"
        >
          <MilestoneEditorFields placeholders="new" />

          {/* 오른쪽 칸: 프로젝트, 날짜, 이슈 안내, 버튼 */}
          <div className="sticky top-0 flex flex-col gap-3">
            <div className="border-border flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
              <span className="text-muted-fg shrink-0">프로젝트</span>
              <div className="w-40">
                <ProjectSelect
                  projects={projects}
                  selectedProjectId={project.id}
                  onChange={handleProjectChange}
                />
              </div>
            </div>

            <MilestoneDateBox createdAt={new Date()} />
            <p className="border-border text-muted-fg rounded-lg border border-dashed p-3 text-xs leading-[1.6]">
              이슈는 만든 뒤 상세 화면 오른쪽 [+ 이슈]에서 추가합니다.
            </p>

            <div className="mt-3 flex items-center justify-end gap-2">
              <span className="text-muted-fg mr-auto text-[11px]">⌘↵ 만들기</span>
              <Button
                size="sm"
                onClick={handleCancel}
              >
                취소
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={isPending}
                onClick={() => void handleSubmit(handleValidSubmit)()}
              >
                만들기
              </Button>
            </div>
          </div>
        </form>
      </FormProvider>
      <LeaveConfirmDialog {...dialogProps} />
    </>
  );
}
