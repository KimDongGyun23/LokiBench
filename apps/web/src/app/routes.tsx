import { replace, type RouteObject } from 'react-router';

import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { ErrorPage } from '@/pages/error/ErrorPage';
import { MilestoneDetailPage } from '@/pages/milestone-detail/MilestoneDetailPage';
import { MilestonesPage } from '@/pages/milestones/MilestonesPage';
import { NewMilestonePage } from '@/pages/new-milestone/NewMilestonePage';
import { NotFoundPage } from '@/pages/not-found/NotFoundPage';
import { PeriodReviewPage } from '@/pages/period-review/PeriodReviewPage';
import { ProjectPage } from '@/pages/project/ProjectPage';
import { ProjectsAdminPage } from '@/pages/projects-admin/ProjectsAdminPage';
import { TodayPage } from '@/pages/today/TodayPage';

import { AppLayout } from './AppLayout';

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
          { path: 'today', element: <TodayPage /> },
          // 주간과 월간을 오갈 때 지금 시각과 열어 둔 창이 넘어가지 않도록 key로 따로 그림
          {
            path: 'week',
            element: (
              <PeriodReviewPage
                key="week"
                unit="week"
              />
            ),
          },
          {
            path: 'month',
            element: (
              <PeriodReviewPage
                key="month"
                unit="month"
              />
            ),
          },
          { path: 'projects/:projectId', element: <ProjectPage view="board" /> },
          { path: 'projects/:projectId/table', element: <ProjectPage view="table" /> },
          { path: 'projects-admin', element: <ProjectsAdminPage /> },
          { path: 'milestones', element: <MilestonesPage /> },
          { path: 'milestones/new', element: <NewMilestonePage /> },
          { path: 'milestones/:milestoneId', element: <MilestoneDetailPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
