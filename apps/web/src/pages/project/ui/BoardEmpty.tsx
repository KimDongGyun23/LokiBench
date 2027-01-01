import { Link } from 'react-router';

import { Button } from '@/shared/ui/Button';

interface BoardEmptyProps {
  projectId: number;
}

/**
 * 열린 마일스톤도 미지정 이슈도 없을 때 레인 대신 마일스톤 관리로 가는 안내를 그린다.
 *
 * @param props.projectId 마일스톤 관리에서 고를 프로젝트
 */
export function BoardEmpty({ projectId }: BoardEmptyProps) {
  return (
    <div className="border-border bg-surface flex flex-col items-center gap-3 rounded-lg border border-dashed px-9 py-9 text-center">
      <h2 className="text-[13px] font-semibold">열린 마일스톤이 없습니다</h2>
      <Button
        asChild
        size="sm"
      >
        <Link to={`/milestones?project=${projectId}`}>마일스톤 관리로 이동</Link>
      </Button>
    </div>
  );
}
