import type { Issue } from '@lokibench/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  buildIssue,
  buildMilestone,
  ISSUES,
  MILESTONES,
  serveBoard,
} from '@/pages/project/test-data';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

// 지난 여름에 닫은 마일스톤까지 든 마일스톤 목록
const TABLE_MILESTONES = [
  ...MILESTONES,
  buildMilestone({ id: 9, title: '여름 독서', closedAt: '2026-09-01T03:00:00.000Z' }),
];

// 닫힌 마일스톤의 이슈까지 든 이슈 목록
const TABLE_ISSUES: Issue[] = [
  ...ISSUES,
  buildIssue({
    id: 4,
    title: '휴가에 읽을 책 고르기',
    milestoneId: 9,
    status: 'DONE',
    closedAt: '2026-08-30T03:00:00.000Z',
  }),
];

/**
 * 표의 한 행에서 칸 글자만 꺼낸다.
 */
function readCells(row: HTMLElement): string[] {
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}

/**
 * 이슈 제목이 든 행을 찾는다.
 */
function findRow(table: HTMLElement, title: string): HTMLElement {
  const row = within(table).getByRole('button', { name: title }).closest('tr');
  if (row === null) throw new Error(`${title} 행이 없음`);
  return row;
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

describe('테이블 레인', () => {
  test('지나온 기록까지 보도록 열린 레인, 미지정 뒤에 닫힌 마일스톤 레인을 둔다', async () => {
    // Given
    serveBoard({ milestones: TABLE_MILESTONES, issues: TABLE_ISSUES });

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    await screen.findByRole('table', { name: '책 고르기' });
    const lanes = within(screen.getByRole('main')).getAllByRole('region');
    expect(lanes.map((lane) => lane.getAttribute('aria-label'))).toEqual([
      '책 고르기',
      '서평 쓰기',
      '미지정',
      '여름 독서',
    ]);
  });

  test('닫힌 계획에 일을 더하려다 거부되지 않도록 닫힌 레인은 닫힘을 보이고 [+ 이슈]를 두지 않는다', async () => {
    // Given
    serveBoard({ milestones: TABLE_MILESTONES, issues: TABLE_ISSUES });

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    const lane = await screen.findByRole('region', { name: '여름 독서' });
    expect(within(lane).getByRole('button', { name: /여름 독서/ })).toHaveTextContent('닫힘');
    expect(within(lane).queryByRole('button', { name: '이슈' })).toBeNull();
  });

  test('보던 레인만 남긴 채 보기를 오가도록 테이블에서 접은 레인은 보드에서도 접혀 있다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });
    const lane = await screen.findByRole('region', { name: '책 고르기' });

    // When
    await user.click(within(lane).getByRole('button', { name: /책 고르기/ }));
    await user.click(screen.getByRole('link', { name: '보드' }));

    // Then
    const boardLane = await screen.findByRole('region', { name: '책 고르기' });
    await waitFor(() => {
      expect(within(boardLane).getByRole('button', { name: /책 고르기/ })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });
  });

  test('아무것도 없다고 오해하지 않도록 닫힌 마일스톤만 있으면 안내 대신 닫힌 레인을 보인다', async () => {
    // Given
    serveBoard({
      milestones: [
        buildMilestone({ id: 7, title: '책 고르기', closedAt: '2026-12-01T03:00:00.000Z' }),
      ],
      issues: [],
    });

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    expect(await screen.findByRole('region', { name: '책 고르기' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '열린 마일스톤이 없습니다' })).toBeNull();
  });
});

describe('이슈 표', () => {
  test('제목 위주로 훑도록 번호, 제목, 상태, 생성, 마감 열에 이슈를 한 줄씩 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    const table = await screen.findByRole('table', { name: '책 고르기' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['번호', '제목', '상태', '생성', '마감']);
    expect(readCells(findRow(table, '소설 세 권 고르기'))).toEqual([
      '#1',
      '소설 세 권 고르기',
      'To do',
      '11/1',
      'D-2',
    ]);
  });

  test('언제 끝냈는지 보도록 닫힌 이슈의 마감 칸은 D-n 대신 닫은 날을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    const table = await screen.findByRole('table', { name: '책 고르기' });
    const cells = readCells(findRow(table, '도서관 예약'));
    expect(cells[4]).toBe('11/3');
  });

  test('어느 해 일인지 헷갈리지 않도록 다른 해에 만든 이슈는 생성 칸에 연도를 붙인다', async () => {
    // Given
    serveBoard({
      issues: [
        buildIssue({ id: 5, title: '작년 독서 목록', createdAt: '2025-12-20T03:00:00.000Z' }),
      ],
    });

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    const table = await screen.findByRole('table', { name: '미지정' });
    expect(readCells(findRow(table, '작년 독서 목록'))[3]).toBe('2025/12/20');
  });

  test('마감 날짜를 따로 찾지 않도록 D-n에 마우스를 올리면 마감 날짜를 띄운다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });
    const table = await screen.findByRole('table', { name: '책 고르기' });

    // When
    await user.hover(within(table).getByText('D-2'));

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('12/8');
  });

  test('비어 있는 계획도 알아보도록 이슈가 없는 레인의 표는 이슈 없음을 보인다', async () => {
    // Given
    serveBoard();

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    expect(await screen.findByRole('table', { name: '서평 쓰기' })).toHaveTextContent('이슈 없음');
  });

  test('테이블에서 바로 고치도록 제목을 누르면 그 이슈의 수정 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });
    const table = await screen.findByRole('table', { name: '책 고르기' });

    // When
    await user.click(within(table).getByRole('button', { name: '소설 세 권 고르기' }));

    // Then
    expect(await screen.findByRole('dialog', { name: '독서 기록 #1' })).toBeInTheDocument();
  });

  test('그 계획에 일을 바로 더하도록 열린 레인의 [+ 이슈]는 그 마일스톤이 골라진 새 이슈 창을 연다', async () => {
    // Given
    serveBoard();
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });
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
  });
});

describe('테이블을 받지 못했을 때', () => {
  test('멈춘 것으로 오해하지 않도록 목록을 받지 못하면 알리고 다시 시도하면 표를 그린다', async () => {
    // Given
    serveBoard();
    server.use(http.get('/api/issues', () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });

    // When
    expect(
      await screen.findByRole('heading', { name: '테이블을 불러오지 못했습니다' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    // Then
    expect(await screen.findByRole('table', { name: '책 고르기' })).toBeInTheDocument();
  });

  test('보던 표를 잃지 않도록 다시 받기가 실패해도 받은 행을 그대로 둔다', async () => {
    // Given
    serveBoard();
    const { queryClient } = renderApp({ route: '/projects/1/table' });
    expect(await screen.findByRole('table', { name: '책 고르기' })).toBeInTheDocument();
    server.use(http.get('/api/issues', () => HttpResponse.error()));

    // When
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['issues'] });
      // 조회 캐시는 바뀐 상태를 다음 틱에 묶어 알리므로 화면이 다시 그려질 때까지 한 틱 기다림
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Then
    expect(screen.getByRole('table', { name: '책 고르기' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: '테이블을 불러오지 못했습니다' }),
    ).not.toBeInTheDocument();
  });
});

describe('정렬', () => {
  // 마감이 서로 다른 이슈가 두 레인에 나뉘어 든 목록
  const SORT_ISSUES: Issue[] = [
    buildIssue({ id: 1, title: '소설 고르기', milestoneId: 7, due: '2026-12-20' }),
    buildIssue({ id: 2, title: '에세이 고르기', milestoneId: 7, due: '2026-12-08' }),
    buildIssue({ id: 3, title: '시집 고르기', milestoneId: 7 }),
    buildIssue({ id: 4, title: '독서대 사기', due: '2026-12-30' }),
    buildIssue({ id: 5, title: '책갈피 사기', due: '2026-12-10' }),
  ];

  /**
   * 표의 행 번호를 위에서부터 꺼낸다.
   */
  function readNumbers(table: HTMLElement): string[] {
    return within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => readCells(row)[0]);
  }

  test('처음에는 이슈를 만든 순으로 보도록 번호 오름차순이고 번호 열 머리에 그 방향을 표시한다', async () => {
    // Given
    serveBoard({ issues: SORT_ISSUES });

    // When
    renderApp({ route: '/projects/1/table' });

    // Then
    const table = await screen.findByRole('table', { name: '책 고르기' });
    expect(readNumbers(table)).toEqual(['#1', '#2', '#3']);
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.getAttribute('aria-sort'))).toEqual([
      'ascending',
      null,
      null,
      null,
      null,
    ]);
  });

  test('모든 레인을 같은 기준으로 훑도록 열 머리를 누르면 모든 표를 그 열로 정렬하고, 다시 누르면 방향을 뒤집는다', async () => {
    // Given
    serveBoard({ issues: SORT_ISSUES });
    const user = userEvent.setup();
    renderApp({ route: '/projects/1/table' });
    const table = await screen.findByRole('table', { name: '책 고르기' });
    const dueHeader = within(table).getByRole('columnheader', { name: '마감' });

    // When
    await user.click(within(dueHeader).getByRole('button', { name: '마감' }));

    // Then
    expect(dueHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(readNumbers(table)).toEqual(['#2', '#1', '#3']);
    expect(readNumbers(screen.getByRole('table', { name: '미지정' }))).toEqual(['#5', '#4']);

    // When
    await user.click(within(dueHeader).getByRole('button', { name: '마감' }));

    // Then
    expect(dueHeader).toHaveAttribute('aria-sort', 'descending');
    expect(readNumbers(table)).toEqual(['#1', '#2', '#3']);
    expect(readNumbers(screen.getByRole('table', { name: '미지정' }))).toEqual(['#4', '#5']);
  });

  test('다시 열어도 같은 순서로 보도록 고른 정렬을 프로젝트별로 기억한다', async () => {
    // Given
    serveBoard({ issues: SORT_ISSUES });
    const user = userEvent.setup();
    const { unmount } = renderApp({ route: '/projects/1/table' });
    const table = await screen.findByRole('table', { name: '책 고르기' });
    await user.click(within(table).getByRole('button', { name: '마감' }));

    // When
    unmount();
    renderApp({ route: '/projects/1/table' });

    // Then
    const reopened = await screen.findByRole('table', { name: '책 고르기' });
    expect(readNumbers(reopened)).toEqual(['#2', '#1', '#3']);
  });
});
