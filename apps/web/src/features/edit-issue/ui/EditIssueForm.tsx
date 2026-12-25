import { useQuery } from '@tanstack/react-query';
import { Dialog } from 'radix-ui';

import { issueQueries } from '@/entities/issue/api/query-options';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { projectQueries } from '@/entities/project/api/query-options';
import { Button } from '@/shared/ui/Button';

import { EditIssueFields } from './EditIssueFields';

interface EditIssueFormProps {
  issueId: number;
  onClose: () => void;
}

/**
 * 이슈 하나를 새로 받아 수정 폼을 그린다.
 *
 * - 목록 캐시의 값이 낡았을 수 있어 열 때마다 서버에서 다시 받은 뒤 그린다
 * - 잠김을 정하려고 그 프로젝트의 마일스톤도 받은 뒤 그린다
 *
 * @param props.issueId 고칠 이슈 id
 * @param props.onClose 폼을 닫을 때 부를 함수
 */
export function EditIssueForm({ issueId, onClose }: EditIssueFormProps) {
  const {
    data: issue,
    isFetchedAfterMount,
    isError,
  } = useQuery({ ...issueQueries.detail(issueId), staleTime: 0 });
  const { data: projects } = useQuery(projectQueries.list());
  const { data: milestones, isError: isMilestonesError } = useQuery({
    ...milestoneQueries.list(issue?.projectId ?? 0),
    enabled: issue !== undefined,
  });

  const isReady = issue !== undefined && isFetchedAfterMount && milestones !== undefined;

  // 받지 못했으면 닫기만 둠
  if (!isReady && (isError || isMilestonesError)) {
    return (
      <div className="flex flex-col gap-4">
        <Dialog.Title className="text-[15px] font-semibold">이슈</Dialog.Title>
        <p className="text-muted-fg text-[13px]">이슈를 불러오지 못했습니다.</p>
        <div className="flex justify-end">
          <Button onClick={onClose}>닫기</Button>
        </div>
      </div>
    );
  }

  if (!isReady) {
    return <Dialog.Title className="text-muted-fg text-[13px]">이슈를 불러오는 중</Dialog.Title>;
  }

  return (
    <EditIssueFields
      issue={issue}
      project={projects?.find(({ id }) => id === issue.projectId)}
      milestones={milestones}
      onClose={onClose}
    />
  );
}
