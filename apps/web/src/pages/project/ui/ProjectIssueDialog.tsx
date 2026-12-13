import { NewIssueForm } from '@/features/create-issue/ui/NewIssueForm';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { FormDialog } from '@/shared/ui/FormDialog';

// 이슈 창에 넘길 값 (새 이슈면 마일스톤, 수정이면 이슈 id)
export type IssueFormTarget =
  { kind: 'new'; milestoneId: number | null } | { kind: 'edit'; issueId: number };

interface ProjectIssueDialogProps {
  projectId: number;
  target: IssueFormTarget | null;
  onClose: () => void;
}

/**
 * 레인에서 여는 새 이슈 창과 이슈 수정 창을 그린다.
 *
 * @param props.projectId 프로젝트 id
 * @param props.target 열 창 (없으면 닫힘)
 * @param props.onClose 창을 닫을 때 부를 함수
 */
export function ProjectIssueDialog({ projectId, target, onClose }: ProjectIssueDialogProps) {
  return (
    <FormDialog
      open={target !== null}
      onClose={onClose}
    >
      {target?.kind === 'new' && (
        <NewIssueForm
          projectId={projectId}
          milestoneId={target.milestoneId}
          onClose={onClose}
        />
      )}
      {target?.kind === 'edit' && (
        <EditIssueForm
          issueId={target.issueId}
          onClose={onClose}
        />
      )}
    </FormDialog>
  );
}
