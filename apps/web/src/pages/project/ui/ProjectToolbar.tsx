import { Link } from 'react-router';

import { cn } from '@/shared/lib/cn';

// 프로젝트 화면의 보기 (보드, 테이블)
export type ProjectView = 'board' | 'table';

const TAB_CLASS =
  'text-muted-fg focus-visible:ring-ring text-control-md inline-flex h-7 items-center rounded-md px-3 outline-none focus-visible:ring-3';

const CURRENT_TAB_CLASS = 'bg-surface text-fg font-semibold shadow-sm';

interface ProjectToolbarProps {
  projectId: number;
  view: ProjectView;
}

/**
 * 프로젝트 화면의 [보드 | 테이블] 탭을 그린다.
 *
 * - 탭은 주소가 다른 링크라서 새로고침해도 고른 보기가 남는다
 *
 * @param props.projectId 프로젝트 id
 * @param props.view 지금 보기
 */
export function ProjectToolbar({ projectId, view }: ProjectToolbarProps) {
  return (
    <div className="flex px-7 pt-3">
      <nav
        aria-label="보기"
        className="bg-muted rounded-control-md flex gap-0.5 p-0.5"
      >
        <Link
          to={`/projects/${projectId}`}
          aria-current={view === 'board' ? 'page' : undefined}
          className={cn(TAB_CLASS, view === 'board' && CURRENT_TAB_CLASS)}
        >
          보드
        </Link>
        <Link
          to={`/projects/${projectId}/table`}
          aria-current={view === 'table' ? 'page' : undefined}
          className={cn(TAB_CLASS, view === 'table' && CURRENT_TAB_CLASS)}
        >
          테이블
        </Link>
      </nav>
    </div>
  );
}
