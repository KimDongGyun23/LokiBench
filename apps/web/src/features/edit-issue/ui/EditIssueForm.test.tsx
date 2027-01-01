import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useRef, useState } from 'react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';

import { createQueryClient } from '@/shared/api/query-client';
import { FormDialog } from '@/shared/ui/FormDialog';
import { Toaster } from '@/shared/ui/toast/Toaster';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

import { EditIssueForm } from './EditIssueForm';

const PROJECTS: Project[] = [
  { id: 1, name: '독서 기록', color: 'indigo', createdAt: '2026-10-01T00:00:00.000Z' },
  { id: 2, name: '가계부', color: 'teal', createdAt: '2026-10-02T00:00:00.000Z' },
];

/**
 * 테스트용 마일스톤을 만든다.
 */
function buildMilestone(fields: Pick<Milestone, 'id' | 'title'> & Partial<Milestone>): Milestone {
  return {
    projectId: 1,
    startDate: null,
    due: null,
    background: '',
    solution: '',
    expectedEffect: '',
    memo: '',
    createdAt: '2026-10-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

// 프로젝트 1의 마일스톤 (열린 것 다음 닫힌 것)
const MILESTONES: Milestone[] = [
  buildMilestone({ id: 7, title: '책 상세 개편' }),
  buildMilestone({ id: 8, title: '10월 버그 수정' }),
  buildMilestone({ id: 9, title: '저자 검색 고도화', closedAt: '2026-10-20T00:00:00.000Z' }),
];

/**
 * 테스트용 이슈를 만든다.
 */
function buildIssue(fields: Partial<Issue> = {}): Issue {
  return {
    id: 18,
    projectId: 1,
    number: 18,
    title: '상세 페이지 기록 버튼 개편',
    due: null,
    milestoneId: 7,
    status: 'IN_PROGRESS',
    statusChangedAt: '2026-10-20T00:00:00.000Z',
    createdAt: '2026-10-01T00:00:00.000Z',
    closedAt: null,
    ...fields,
  };
}

/**
 * 수정 폼이 받을 이슈 한 건을 정한다.
 */
function serveIssue(issue: Issue) {
  server.use(http.get('/api/issues/:id', () => HttpResponse.json(issue)));
}

/**
 * 여는 쪽처럼 창에 수정 폼을 띄우고, 닫으면 폼을 내린다.
 */
function DialogHarness({ issueId, onClose }: { issueId: number; onClose: () => void }) {
  const [open, setOpen] = useState(true);
  const returnFocusRef = useRef<HTMLElement>(null);
  const handleClose = () => {
    setOpen(false);
    onClose();
  };
  return (
    <FormDialog
      open={open}
      onClose={handleClose}
      returnFocusRef={returnFocusRef}
    >
      <EditIssueForm
        issueId={issueId}
        onClose={handleClose}
      />
    </FormDialog>
  );
}

/**
 * 수정 폼을 앱과 같은 조회 캐시, 라우터, 토스트와 함께 연다.
 */
function renderDialog(issueId: number) {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <DialogHarness
          issueId={issueId}
          onClose={onClose}
        />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onClose };
}

beforeEach(() => {
  // Given: 프로젝트 2개, 프로젝트 1에만 마일스톤이 있음
  server.use(
    http.get('/api/projects', () => HttpResponse.json(PROJECTS)),
    http.get('/api/milestones', ({ request }) => {
      const projectId = new URL(request.url).searchParams.get('projectId');
      return HttpResponse.json(projectId === '1' ? MILESTONES : []);
    }),
  );
});

// sonner는 토스트 목록을 모듈 전역에 들고 있어서, 남은 토스트가 다음 테스트에 보이지 않게 지움
afterEach(() => {
  act(() => {
    toast.dismiss();
  });
});

describe('이슈 수정', () => {
  test('어느 이슈인지 알 수 있도록 머리줄에 프로젝트와 번호를 보이고 열 때 이슈를 새로 받는다', async () => {
    // Given
    serveIssue(buildIssue());

    // When
    renderDialog(18);

    // Then
    const dialog = await screen.findByRole('dialog', { name: '독서 기록 #18' });
    expect(within(dialog).getByRole('textbox', { name: '제목' })).toHaveValue(
      '상세 페이지 기록 버튼 개편',
    );
    expect(within(dialog).getByRole('combobox', { name: '상태' })).toHaveTextContent('In progress');
  });

  test('잘못 닫은 이슈를 하던 단계로 돌려놓도록 DONE이어도 상태 메뉴에 모든 상태가 있고 다른 칸은 잠긴다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue({ status: 'DONE', closedAt: '2026-10-21T00:00:00.000Z' }));
    renderDialog(18);

    expect(await screen.findByRole('textbox', { name: '제목' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: '마일스톤' })).toBeDisabled();

    // When
    await user.click(screen.getByRole('combobox', { name: '상태' }));

    // Then
    const names = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(names).toEqual(['To do', 'In progress', 'In review', 'Done']);
  });

  test('닫힌 마일스톤의 이슈는 다시 열 수 없으므로 상태도 잠기고, 마일스톤 관리로 가는 안내와 [닫기]만 보인다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', milestoneId: 9 }));

    // When
    renderDialog(18);

    // Then
    expect(await screen.findByRole('combobox', { name: '상태' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: '마일스톤' })).toHaveTextContent(
      '저자 검색 고도화 (닫힘)',
    );
    expect(screen.getByRole('link', { name: '마일스톤 관리' })).toHaveAttribute(
      'href',
      '/milestones?project=1',
    );
    expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '취소' })).not.toBeInTheDocument();
  });

  test('바꾼 것이 없으면 요청 없이 닫는다', async () => {
    // Given
    const user = userEvent.setup();
    const requests: unknown[] = [];
    serveIssue(buildIssue());
    server.use(
      http.patch('/api/issues/:id', async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(buildIssue());
      }),
    );
    const { onClose } = renderDialog(18);
    await screen.findByRole('textbox', { name: '제목' });

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(requests).toHaveLength(0);
  });

  test('열린 이슈는 단계를 건너뛸 수 있도록 상태 메뉴에 넷 모두 보인다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue({ status: 'IN_REVIEW' }));
    renderDialog(18);

    // When
    await user.click(await screen.findByRole('combobox', { name: '상태' }));

    // Then
    const names = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(names).toEqual(['To do', 'In progress', 'In review', 'Done']);
  });

  test('폼이 바뀐 칸을 따로 고르지 않도록 마일스톤만 바꿔도 칸 전부를 보내고 저장했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests: unknown[] = [];
    serveIssue(buildIssue());
    server.use(
      http.patch('/api/issues/:id', async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(buildIssue({ milestoneId: 8 }));
      }),
    );
    const { onClose } = renderDialog(18);
    await user.click(await screen.findByRole('combobox', { name: '마일스톤' }));
    await user.click(await screen.findByRole('option', { name: '10월 버그 수정' }));

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(await screen.findByText('#18 이슈를 저장했습니다.')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    expect(requests).toEqual([
      { title: '상세 페이지 기록 버튼 개편', due: null, status: 'IN_PROGRESS', milestoneId: 8 },
    ]);
  });

  test('상태 되돌리기를 두지 않으므로 상태를 바꿔 저장해도 되돌리기 없이 저장했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue());
    server.use(
      http.patch('/api/issues/:id', () => HttpResponse.json(buildIssue({ status: 'DONE' }))),
    );
    renderDialog(18);
    await user.click(await screen.findByRole('combobox', { name: '상태' }));
    await user.click(await screen.findByRole('option', { name: 'Done' }));

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(await screen.findByText('#18 이슈를 저장했습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
  });

  test('고친 값을 잃지 않도록 저장이 실패하면 폼을 연 채 저장하지 못했다고 알린다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue());
    server.use(
      http.patch('/api/issues/:id', () =>
        HttpResponse.json({ code: 'INTERNAL', message: 'internal' }, { status: 500 }),
      ),
    );
    const { onClose } = renderDialog(18);
    await user.type(await screen.findByRole('textbox', { name: '제목' }), ' 더함');

    // When
    await user.click(screen.getByRole('button', { name: '저장' }));

    // Then
    expect(
      await screen.findByText('이슈를 저장하지 못했습니다. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('바꾼 값이 있어도 [취소]는 확인 없이 닫는다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue());
    const { onClose } = renderDialog(18);
    await user.type(await screen.findByRole('textbox', { name: '제목' }), ' 더함');

    // When
    await user.click(screen.getByRole('button', { name: '취소' }));

    // Then
    expect(onClose).toHaveBeenCalled();
  });

  test('창이 불러오는 중에 멈추지 않도록 마일스톤을 받지 못해도 받지 못했다고 알리고 [닫기]를 둔다', async () => {
    // Given: 이슈는 받지만 마일스톤 목록은 응답이 없음
    const user = userEvent.setup();
    serveIssue(buildIssue());
    server.use(http.get('/api/milestones', () => HttpResponse.error()));
    const { onClose } = renderDialog(18);
    expect(await screen.findByText('이슈를 불러오지 못했습니다.')).toBeInTheDocument();

    // When
    await user.click(screen.getByRole('button', { name: '닫기' }));

    // Then
    expect(onClose).toHaveBeenCalled();
  });
});

/**
 * 이슈 상자의 행처럼 버튼을 눌러 수정 폼을 연다 (연 버튼에 포커스가 있는 채로 창이 뜸).
 */
function OpenerHarness({ issueId }: { issueId: number }) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const handleClose = () => setOpen(false);
  return (
    <>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen(true)}
      >
        이슈 열기
      </button>
      <FormDialog
        open={open}
        onClose={handleClose}
        returnFocusRef={openerRef}
      >
        <EditIssueForm
          issueId={issueId}
          onClose={handleClose}
        />
      </FormDialog>
    </>
  );
}

/**
 * 버튼을 눌러 수정 폼을 연다.
 */
async function openFromButton(issueId: number) {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <OpenerHarness issueId={issueId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole('button', { name: '이슈 열기' }));
}

/**
 * 포커스가 이슈 폼 창 안에 있는지 확인한다.
 */
function expectFocusInDialog() {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement)) throw new Error('포커스된 요소가 없음');
  expect(screen.getByRole('dialog')).toContainElement(focused);
}

describe('열 때 포커스', () => {
  test('제목을 고칠 수 없는 닫힌 이슈도 키보드로 폼을 다룰 수 있도록 포커스가 창 안에서 시작한다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', closedAt: '2026-10-21T00:00:00.000Z' }));

    // When
    await openFromButton(18);

    // Then
    expect(await screen.findByRole('textbox', { name: '제목' })).toBeDisabled();
    await waitFor(expectFocusInDialog);
  });

  test('닫힌 마일스톤의 이슈도 [닫기]까지 키보드로 갈 수 있도록 포커스가 창 안에서 시작한다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', milestoneId: 9 }));

    // When
    await openFromButton(18);

    // Then
    expect(await screen.findByRole('combobox', { name: '상태' })).toBeDisabled();
    await waitFor(expectFocusInDialog);
  });

  test('불러오는 동안에도 창이 열린 것을 알 수 있도록 포커스가 창 안에 있다', async () => {
    // Given: 이슈 응답을 붙잡아 둠
    const gate = createResponseGate();
    server.use(
      http.get('/api/issues/:id', async () => {
        await gate.wait();
        return HttpResponse.json(buildIssue());
      }),
    );

    // When
    await openFromButton(18);

    // Then
    expect(await screen.findByText('이슈를 불러오는 중')).toBeInTheDocument();
    await waitFor(expectFocusInDialog);
    gate.release();
  });

  test('고칠 수 있는 이슈는 바로 제목을 고치도록 포커스가 제목 칸으로 간다', async () => {
    // Given
    serveIssue(buildIssue());

    // When
    await openFromButton(18);

    // Then
    const title = await screen.findByRole('textbox', { name: '제목' });
    await waitFor(() => expect(title).toHaveFocus());
  });
});
