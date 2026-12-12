import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderApp } from '@/test/render';
import { server } from '@/test/server';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T03:00:00.000Z' },
];

/**
 * 테스트용 마일스톤을 만든다. 정하지 않은 칸은 빈 값이고 프로젝트는 독서 기록이다.
 */
function buildMilestone(fields: Partial<Milestone> & Pick<Milestone, 'id' | 'title'>): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 테스트용 이슈를 만든다. 정하지 않은 칸은 마일스톤 없는 할 일 상태의 빈 값이다.
 */
function buildIssue(fields: Partial<Issue> & Pick<Issue, 'id' | 'title'>): Issue {
  return {
    projectId: 1,
    number: fields.id,
    due: null,
    milestoneId: null,
    status: 'TODO',
    statusChangedAt: '2026-11-01T03:00:00.000Z',
    createdAt: '2026-11-01T03:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

const MILESTONES: Milestone[] = [
  buildMilestone({ id: 8, title: '서평 쓰기' }),
  buildMilestone({ id: 7, title: '책 고르기', due: '2026-12-10' }),
];

const ISSUES: Issue[] = [
  buildIssue({ id: 1, title: '소설 세 권 고르기', milestoneId: 7, due: '2026-12-08' }),
  buildIssue({
    id: 2,
    title: '도서관 예약',
    milestoneId: 7,
    status: 'DONE',
    closedAt: '2026-11-03T03:00:00.000Z',
  }),
  buildIssue({ id: 3, title: '읽을 책 목록 정리', status: 'IN_PROGRESS' }),
];

// 서버가 줄 마일스톤과 이슈
interface ServeBoardParams {
  milestones?: Milestone[];
  issues?: Issue[];
}

/**
 * 보드 하나를 그리는 데 서버가 줄 값을 정한다.
 */
function serveBoard({ milestones = MILESTONES, issues = ISSUES }: ServeBoardParams = {}) {
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', () => HttpResponse.json(milestones)),
    http.get('/api/issues', () => HttpResponse.json(issues)),
    http.get('/api/issues/:id', ({ params }) =>
      HttpResponse.json(issues.find(({ id }) => String(id) === params.id)),
    ),
  );
}

beforeEach(() => {
  // Given: 오늘은 로컬 2026-12-06
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 6, 9));
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('보드 레인', () => {
  test('급한 계획부터 보도록 레인을 마감 빠른 순으로 놓고 마일스톤 없는 이슈는 미지정 레인에 모은다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    await screen.findByRole('region', { name: '책 고르기' });
    const lanes = within(screen.getByRole('main')).getAllByRole('region');
    expect(lanes.map((lane) => lane.getAttribute('aria-label'))).toEqual([
      '책 고르기',
      '서평 쓰기',
      '미지정',
    ]);
  });

  test('계획의 마감과 진행을 한눈에 보도록 레인 머리에 제목, 마감 괄호, 완료 / 전체를 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '책 고르기' });
    const header = within(lane).getByRole('button', { name: /책 고르기/ });
    expect(header).toHaveTextContent('(~12/10)');
    expect(header).toHaveTextContent('1 / 2');
  });

  test('남은 날을 세지 않아도 되도록 카드에 번호와 마감 D-n을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const card = await screen.findByRole('button', { name: /소설 세 권 고르기/ });
    expect(card).toHaveTextContent('#1');
    expect(card).toHaveTextContent('D-2');
  });

  test('카드가 어느 상태인지 알도록 카드를 상태별 열에 나눠 놓는다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '미지정' });
    const column = within(lane).getByRole('group', { name: 'In progress' });
    expect(within(column).getByRole('button', { name: /읽을 책 목록 정리/ })).toBeInTheDocument();
  });

  test('빈 레인도 일을 더할 자리임을 알도록 이슈가 없는 레인은 To do 열에 이슈 없음을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    const lane = await screen.findByRole('region', { name: '서평 쓰기' });
    expect(within(lane).getByRole('group', { name: 'To do' })).toHaveTextContent('이슈 없음');
  });
});

describe('레인 접기', () => {
  test('보던 레인만 남기도록 머리를 누르면 열을 접고, 다시 열어도 접힌 채 보인다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    const { unmount } = renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(within(lane).getByRole('button', { name: /책 고르기/ }));

    // Then
    expect(within(lane).getByRole('button', { name: /책 고르기/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(lane).queryByRole('group', { name: 'To do' })).toBeNull();

    unmount();
    renderApp({ route: '/projects/1' });
    const reopenedLane = await screen.findByRole('region', { name: '책 고르기' });
    expect(within(reopenedLane).queryByRole('group', { name: 'To do' })).toBeNull();
    expect(
      within(screen.getByRole('region', { name: '서평 쓰기' })).getByRole('group', {
        name: 'To do',
      }),
    ).toBeInTheDocument();
  });

  test('그 계획에 일을 바로 더하도록 [+ 이슈]는 레인을 접지 않고 그 마일스톤이 골라진 새 이슈 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(within(lane).getByRole('button', { name: '이슈' }));

    // Then
    const dialog = await screen.findByRole('dialog', { name: '새 이슈' });
    await waitFor(() => {
      expect(within(dialog).getByRole('combobox', { name: '마일스톤' })).toHaveTextContent(
        '책 고르기',
      );
    });
    // 창이 열리면 뒤 화면은 화면 읽기에서 빠지므로 숨은 요소까지 찾음
    expect(within(lane).getByRole('button', { name: /책 고르기/, hidden: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
});

describe('카드 열기', () => {
  test('보드에서 바로 고치도록 카드를 누르면 그 이슈의 수정 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });

    // When
    await user.click(await screen.findByRole('button', { name: /소설 세 권 고르기/ }));

    // Then
    expect(await screen.findByRole('dialog', { name: '독서 기록 #1' })).toBeInTheDocument();
  });

  test('키보드로 끌 수 없음을 오해하지 않도록 카드 설명은 마우스로 끌고 Enter로 수정 창을 연다고 알린다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('button', { name: /소설 세 권 고르기/ }),
    ).toHaveAccessibleDescription(
      '마우스로 끌어 다른 열이나 레인으로 옮깁니다. Enter를 누르면 이슈 수정 창이 열립니다.',
    );
  });
});

describe('보드가 비었거나 받지 못했을 때', () => {
  test('무엇부터 할지 알도록 마일스톤도 미지정 이슈도 없으면 마일스톤 관리로 가는 길을 보인다', async () => {
    // Given
    serveBoard({ milestones: [], issues: [] });

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '열린 마일스톤이 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '마일스톤 관리로 이동' })).toHaveAttribute(
      'href',
      '/milestones?project=1',
    );
  });

  test('마일스톤이 있는데 없다고 오해하지 않도록 마일스톤을 모두 닫았으면 열린 마일스톤이 없다고 알린다', async () => {
    // Given
    serveBoard({
      milestones: [
        buildMilestone({ id: 7, title: '책 고르기', closedAt: '2026-12-01T03:00:00.000Z' }),
      ],
      issues: [],
    });

    // When
    renderApp({ route: '/projects/1' });

    // Then
    expect(
      await screen.findByRole('heading', { name: '열린 마일스톤이 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('아직 마일스톤이 없습니다')).not.toBeInTheDocument();
  });

  test('멈춘 것으로 오해하지 않도록 목록을 받지 못하면 알리고 다시 시도하면 보드를 그린다', async () => {
    // Given
    serveBoard();
    server.use(http.get('/api/issues', () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderApp({ route: '/projects/1' });

    // When
    expect(
      await screen.findByRole('heading', { name: '보드를 불러오지 못했습니다' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await screen.findByRole('region', { name: '책 고르기' })).toBeInTheDocument();
  });
});
