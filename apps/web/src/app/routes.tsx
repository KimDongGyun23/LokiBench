import { replace, type RouteObject } from 'react-router';

import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { ErrorPage } from '@/pages/error/ErrorPage';
import { MilestoneDetailPage } from '@/pages/milestone-detail/MilestoneDetailPage';
import { MilestonesPage } from '@/pages/milestones/MilestonesPage';
import { NewMilestonePage } from '@/pages/new-milestone/NewMilestonePage';
import { NotFoundPage } from '@/pages/not-found/NotFoundPage';
import { ProjectPage } from '@/pages/project/ProjectPage';
import { ProjectsAdminPage } from '@/pages/projects-admin/ProjectsAdminPage';
import { PageNotice } from '@/shared/ui/PageNotice';
import { TopBar } from '@/shared/ui/TopBar';

import { AppLayout } from './AppLayout';

interface PlaceholderPageEntry {
  path: string;
  title: string;
  featureNumber: number;
}

// 아직 만들지 않은 화면. 화면을 만드는 기능에서 여기서 빼고 경로 표에 한 줄을 더함
const PLACEHOLDER_PAGES: PlaceholderPageEntry[] = [
  { path: 'today', title: '오늘', featureNumber: 8 },
  { path: 'week', title: '주간', featureNumber: 8 },
  { path: 'month', title: '월간', featureNumber: 8 },
];

/**
 * 아직 만들지 않은 화면 한 줄을 제목과 준비 중 안내만 있는 경로로 바꾼다.
 *
 * @param page 주소, 제목, 만들 기능 번호
 * @returns 자리 화면 경로
 */
function toPlaceholderRoute({ path, title, featureNumber }: PlaceholderPageEntry): RouteObject {
  return {
    path,
    element: (
      <>
        <TopBar title={title} />
        <PageNotice
          title="준비 중인 화면"
          description={`${featureNumber}번 기능에서 구현됩니다.`}
        />
      </>
    ),
  };
}

/**
 * 주소마다 보일 화면
 *
 * - 모든 화면은 사이드바가 있는 같은 틀(AppLayout) 안에 그려짐
 * - 화면이 그리다 오류를 던지면 틀은 남기고 본문 자리에만 오류 화면을 그림
 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { index: true, loader: () => replace('/dashboard') },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'projects/:projectId', element: <ProjectPage view="board" /> },
          { path: 'projects/:projectId/table', element: <ProjectPage view="table" /> },
          { path: 'projects-admin', element: <ProjectsAdminPage /> },
          { path: 'milestones', element: <MilestonesPage /> },
          { path: 'milestones/new', element: <NewMilestonePage /> },
          { path: 'milestones/:milestoneId', element: <MilestoneDetailPage /> },
          ...PLACEHOLDER_PAGES.map(toPlaceholderRoute),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
