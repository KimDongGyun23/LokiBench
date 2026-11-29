import { replace, type RouteObject } from 'react-router';

import { PageNotice } from '@/components/PageNotice';
import { TopBar } from '@/components/TopBar';
import { ErrorPage } from '@/screens/error/ErrorPage';
import { MilestonesPage } from '@/screens/milestones/MilestonesPage';
import { NewMilestonePage } from '@/screens/milestones/NewMilestonePage';
import { NotFoundPage } from '@/screens/not-found/NotFoundPage';
import { ProjectPage } from '@/screens/project/ProjectPage';
import { ProjectsAdminPage } from '@/screens/projects-admin/ProjectsAdminPage';

import { AppLayout } from './AppLayout';

interface PlaceholderPageEntry {
  path: string;
  title: string;
  featureNumber: number;
}

// 아직 만들지 않은 화면. 화면을 만드는 기능에서 여기서 빼고 경로 표에 한 줄을 더함
const PLACEHOLDER_PAGES: PlaceholderPageEntry[] = [
  { path: 'dashboard', title: '대시보드', featureNumber: 9 },
  { path: 'today', title: '오늘', featureNumber: 8 },
  { path: 'week', title: '주간', featureNumber: 8 },
  { path: 'month', title: '월간', featureNumber: 8 },
];

// 마일스톤 화면 자리. 화면을 하나씩 만들며 실제 화면으로 바꿈
const MILESTONE_PAGES: PlaceholderPageEntry[] = [
  { path: 'milestones/:milestoneId', title: '마일스톤', featureNumber: 3 },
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
          { path: 'projects/:projectId', element: <ProjectPage /> },
          { path: 'projects-admin', element: <ProjectsAdminPage /> },
          { path: 'milestones', element: <MilestonesPage /> },
          { path: 'milestones/new', element: <NewMilestonePage /> },
          ...MILESTONE_PAGES.map(toPlaceholderRoute),
          ...PLACEHOLDER_PAGES.map(toPlaceholderRoute),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
