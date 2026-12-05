import type { Project } from '@lokibench/shared/contracts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderApp } from '@/test/render';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

const PROJECTS: Project[] = [
  {
    id: 1,
    name: '독서 기록',
    color: 'indigo',
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T00:00:00.000Z' },
  { id: 3, name: '블로그', color: 'rose', createdAt: '2026-10-03T00:00:00.000Z' },
];

beforeEach(() => {
  // Given: 서버에 프로젝트가 만든 순서대로 3개 있음
  server.use(http.get('/api/projects', () => HttpResponse.json(PROJECTS)));
});

describe('사이드바', () => {
  test('보던 프로젝트의 마일스톤으로 바로 가도록 프로젝트 화면에서는 마일스톤 관리 링크에 그 프로젝트를 싣는다', async () => {
    // When
    renderApp({ route: '/projects/2' });

    // Then
    expect(await screen.findByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones?project=2',
    );
  });

  test('마일스톤 화면 안에서 프로젝트를 바꿔도 그 프로젝트에 머물도록 지금 주소의 프로젝트를 링크에 싣는다', async () => {
    // When
    renderApp({ route: '/milestones?project=3' });

    // Then
    expect(await screen.findByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones?project=3',
    );
  });

  test('주소 끝의 / 때문에 보던 프로젝트를 잃지 않도록 /milestones/ 에서도 주소의 프로젝트를 링크에 싣는다', async () => {
    // When
    renderApp({ route: '/milestones/?project=3' });

    // Then
    expect(await screen.findByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones?project=3',
    );
  });

  test('프로젝트와 상관없는 화면에서는 마일스톤 관리 링크에 프로젝트를 싣지 않는다', async () => {
    // When
    renderApp({ route: '/dashboard' });

    // Then
    expect(await screen.findByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones',
    );
  });

  test('만든 순서를 그대로 믿을 수 있도록 프로젝트를 서버가 준 순서대로 보인다', async () => {
    // When
    renderApp({ route: '/dashboard' });

    // Then
    const items = await screen.findAllByRole('link', { name: /독서 기록|가계부|블로그/ });
    expect(items.map((item) => item.textContent)).toEqual(['독서 기록', '가계부', '블로그']);
  });

  test('지금 어느 화면인지 알 수 있도록 현재 화면 항목만 선택 상태로 둔다', async () => {
    // When
    renderApp({ route: '/projects-admin' });

    // Then
    expect(await screen.findByRole('link', { name: '프로젝트 관리' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: '대시보드' })).not.toHaveAttribute('aria-current');
  });

  test('어느 프로젝트를 보고 있는지 알 수 있도록 프로젝트 화면에서는 그 프로젝트 항목만 선택 상태로 둔다', async () => {
    // When
    renderApp({ route: '/projects/2' });

    // Then
    expect(await screen.findByRole('link', { name: '가계부' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: '독서 기록' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: '프로젝트 관리' })).not.toHaveAttribute('aria-current');
  });

  test('api가 꺼져 있어도 다른 화면으로 갈 수 있도록 프로젝트 묶음에만 불러오기 실패를 보인다', async () => {
    // Given
    server.use(http.get('/api/projects', () => HttpResponse.error()));

    // When
    renderApp({ route: '/dashboard' });

    // Then
    expect(await screen.findByText('불러오지 못했습니다')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '대시보드' })).toBeInTheDocument();
  });

  test('멈춘 것으로 오해하지 않도록 프로젝트 목록을 받는 동안 불러오는 중임을 보인다', async () => {
    // Given: 목록 응답을 붙잡아 둠
    const gate = createResponseGate();
    server.use(
      http.get('/api/projects', async () => {
        await gate.wait();
        return HttpResponse.json(PROJECTS);
      }),
    );

    // When
    renderApp({ route: '/dashboard' });

    // Then
    expect(screen.getByRole('status', { name: '프로젝트 목록 불러오는 중' })).toBeInTheDocument();
    gate.release();
    expect(await screen.findByRole('link', { name: '가계부' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: '프로젝트 목록 불러오는 중' })).toBeNull();
  });

  test('버튼이 눌렸음을 알 수 있도록 다시 시도를 누르면 불러오는 중임을 보이고 받은 목록을 그린다', async () => {
    // Given
    const user = userEvent.setup();
    server.use(http.get('/api/projects', () => HttpResponse.error()));
    renderApp({ route: '/dashboard' });
    const retryButton = await screen.findByRole('button', { name: '다시 시도' });
    const gate = createResponseGate();
    server.use(
      http.get('/api/projects', async () => {
        await gate.wait();
        return HttpResponse.json(PROJECTS);
      }),
    );

    // When
    await user.click(retryButton);

    // Then
    expect(screen.getByRole('status', { name: '프로젝트 목록 불러오는 중' })).toBeInTheDocument();
    gate.release();
    expect(await screen.findByRole('link', { name: '가계부' })).toBeInTheDocument();
    expect(screen.queryByText('불러오지 못했습니다')).toBeNull();
  });
});

describe('공통 틀', () => {
  test('새 화면을 처음부터 볼 수 있도록 다른 화면으로 옮기면 본문 스크롤을 맨 위로 돌린다', async () => {
    // Given
    const user = userEvent.setup();
    renderApp({ route: '/dashboard' });
    const main = screen.getByRole('main');
    main.scrollTop = 120;

    // When
    await user.click(screen.getByRole('link', { name: '오늘' }));

    // Then
    expect(await screen.findByRole('heading', { name: '오늘' })).toBeInTheDocument();
    expect(main.scrollTop).toBe(0);
  });
});

describe('경로', () => {
  test('지워졌거나 잘못된 주소에서 길을 잃지 않도록 없는 프로젝트 id는 대시보드로 가는 길과 함께 알린다', async () => {
    // When
    renderApp({ route: '/projects/999' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '존재하지 않는 프로젝트' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '대시보드로 이동' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });

  test.each(['01', '1.0', '1e0', '0x1', '%201'])(
    '화면과 사이드바 선택이 어긋나지 않도록 양의 정수 표기가 아닌 id %s 는 없는 프로젝트로 알린다',
    async (projectId) => {
      // When
      renderApp({ route: `/projects/${projectId}` });

      // Then
      expect(
        await screen.findByRole('heading', { name: '존재하지 않는 프로젝트' }),
      ).toBeInTheDocument();
    },
  );

  test('주소가 가리키는 프로젝트를 알 수 있도록 프로젝트 화면 제목에 그 이름을 보인다', async () => {
    // When
    renderApp({ route: '/projects/2' });

    // Then
    expect(await screen.findByRole('heading', { name: '가계부' })).toBeInTheDocument();
  });

  test('멈춘 것으로 오해하지 않도록 프로젝트 화면은 목록을 받는 동안 불러오는 중임을 보인다', async () => {
    // Given: 목록 응답을 붙잡아 둠
    const gate = createResponseGate();
    server.use(
      http.get('/api/projects', async () => {
        await gate.wait();
        return HttpResponse.json(PROJECTS);
      }),
    );

    // When
    renderApp({ route: '/projects/2' });

    // Then
    expect(await screen.findByRole('status', { name: '프로젝트 불러오는 중' })).toBeInTheDocument();
    gate.release();
    expect(await screen.findByRole('heading', { name: '가계부' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: '프로젝트 불러오는 중' })).toBeNull();
  });

  test('잘못된 주소에서 길을 잃지 않도록 없는 경로는 대시보드로 가는 길과 함께 알린다', async () => {
    // When
    renderApp({ route: '/nope' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '존재하지 않는 페이지' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '대시보드로 이동' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });

  test('첫 화면을 따로 고르지 않도록 / 는 대시보드로 보낸다', async () => {
    // When
    renderApp({ route: '/' });

    // Then
    expect(await screen.findByRole('heading', { name: '대시보드' })).toBeInTheDocument();
  });
});
