import type { IssueDialogTarget } from '@/entities/issue/model/issue-dialog';
import { NewIssueForm } from '@/features/create-issue/ui/NewIssueForm';
import { EditIssueForm } from '@/features/edit-issue/ui/EditIssueForm';
import { FormDialog } from '@/shared/ui/FormDialog';

interface IssueDialogHostProps {
  // 열 창 (없으면 닫힘)
  target: IssueDialogTarget | null;
  onClose: () => void;
}

/**
 * 앱에 하나 있는 이슈 창. 새 이슈 폼이나 이슈 수정 폼을 그린다.
 *
 * @param props.target 열 창
 * @param props.onClose 창을 닫을 때 부를 함수
 */
export function IssueDialogHost({ target, onClose }: IssueDialogHostProps) {
  return (
    <FormDialog
      open={target !== null}
      onClose={onClose}
    >
      {target?.kind === 'new' && (
        <NewIssueForm
          projectId={target.projectId}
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
