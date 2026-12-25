import { QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { routes } from '@/app/routes';
import { createQueryClient } from '@/shared/api/query-client';

interface RenderAppOptions {
  route?: string;
}

// 렌더 결과와, 주소를 확인할 수 있는 라우터, 다시 받기를 일으킬 수 있는 조회 캐시
interface RenderAppResult extends RenderResult {
  router: ReturnType<typeof createMemoryRouter>;
  queryClient: ReturnType<typeof createQueryClient>;
}

/**
 * 앱 전체를 실제 경로 표와 새 조회 캐시로 그린다.
 *
 * - 조회 캐시는 부를 때마다 새로 만들어서 테스트끼리 응답이 섞이지 않는다
 * - 조회 캐시의 기본 옵션은 실제 앱과 같다
 *
 * @param options.route 처음 열 주소 (기본 `/`)
 * @returns Testing Library의 렌더 결과, 지금 주소를 볼 수 있는 라우터, 조회 캐시
 */
export function renderApp({ route = '/' }: RenderAppOptions = {}): RenderAppResult {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(routes, { initialEntries: [route] });

  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router, queryClient };
}
