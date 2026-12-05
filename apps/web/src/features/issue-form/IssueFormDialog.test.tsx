import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';

import { createQueryClient } from '@/shared/api/query-client';
import { Toaster } from '@/shared/ui/toast/Toaster';
import { createResponseGate } from '@/test/response-gate';
import { server } from '@/test/server';

import { IssueFormDialog, type IssueFormTarget } from './IssueFormDialog';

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

interface DialogHarnessProps {
  initialTarget: IssueFormTarget;
  onClose: () => void;
}

/**
 * 여는 쪽처럼 닫으면 폼을 내린다.
 */
function DialogHarness({ initialTarget, onClose }: DialogHarnessProps) {
  const [target, setTarget] = useState<IssueFormTarget | null>(initialTarget);
  return (
    <IssueFormDialog
      target={target}
      onClose={() => {
        setTarget(null);
        onClose();
      }}
    />
  );
}

/**
 * 이슈 폼을 앱과 같은 조회 캐시, 라우터, 토스트와 함께 연다.
 */
function renderDialog(target: IssueFormTarget) {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <DialogHarness
          initialTarget={target}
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

describe('새 이슈', () => {
  test('마일스톤 상세에서 연 이슈가 그 마일스톤에 들어가도록 프로젝트와 마일스톤이 골라져 있고, 새 이슈는 늘 To do라 상태 칸이 없다', async () => {
    // When
    renderDialog({ kind: 'new', projectId: 1, milestoneId: 7 });

    // Then
    expect(await screen.findByRole('dialog', { name: '새 이슈' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: '프로젝트' })).toHaveTextContent('독서 기록'),
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: '마일스톤' })).toHaveTextContent('책 상세 개편'),
    );
    expect(screen.queryByRole('combobox', { name: '상태' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveFocus();
  });

  test('다른 프로젝트의 마일스톤에 넣지 않도록 프로젝트를 바꾸면 마일스톤이 미지정으로 돌아간다', async () => {
    // Given
    const user = userEvent.setup();
    renderDialog({ kind: 'new', projectId: 1, milestoneId: 7 });
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: '마일스톤' })).toHaveTextContent('책 상세 개편'),
    );

    // When
    await user.click(screen.getByRole('combobox', { name: '프로젝트' }));
    await user.click(await screen.findByRole('option', { name: '가계부' }));

    // Then
    expect(screen.getByRole('combobox', { name: '마일스톤' })).toHaveTextContent('미지정');
  });

  test('빈 이슈가 생기지 않도록 제목이 비면 요청 없이 제목 칸 아래에 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests: unknown[] = [];
    server.use(
      http.post('/api/issues', async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(buildIssue(), { status: 201 });
      }),
    );
    renderDialog({ kind: 'new', projectId: 1, milestoneId: null });
    await screen.findByRole('textbox', { name: '제목' });

    // When
    await user.click(screen.getByRole('button', { name: '만들기' }));

    // Then
    expect(await screen.findByText('제목을 입력해 주세요.')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  test('만들면 고른 칸으로 요청하고, 폼을 닫고 번호를 알린다', async () => {
    // Given
    const user = userEvent.setup();
    const requests: unknown[] = [];
    server.use(
      http.post('/api/issues', async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(buildIssue({ id: 41, number: 41 }), { status: 201 });
      }),
    );
    const { onClose } = renderDialog({ kind: 'new', projectId: 1, milestoneId: 7 });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), ' 표지 비율 통일 ');

    // When: 제목 칸에서 Enter
    await user.keyboard('{Enter}');

    // Then
    expect(await screen.findByText('#41 이슈를 만들었습니다.')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    expect(requests).toEqual([
      { projectId: 1, title: '표지 비율 통일', due: null, milestoneId: 7 },
    ]);
  });

  test('한글을 고르는 중 누른 Enter로 저장하지 않도록 제목 칸의 조합 중 Enter는 무시한다', async () => {
    // Given
    const requests: unknown[] = [];
    server.use(
      http.post('/api/issues', async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(buildIssue(), { status: 201 });
      }),
    );
    renderDialog({ kind: 'new', projectId: 1, milestoneId: null });
    const title = await screen.findByRole('textbox', { name: '제목' });
    fireEvent.change(title, { target: { value: '표지' } });

    // When
    fireEvent.keyDown(title, { key: 'Enter', isComposing: true });
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Then
    expect(requests).toHaveLength(0);
    expect(screen.getByRole('dialog', { name: '새 이슈' })).toBeInTheDocument();
  });

  test('달력만 닫으려던 것이므로 달력이 펼쳐진 채 ESC를 누르면 달력만 닫히고 폼은 그대로다', async () => {
    // Given
    const user = userEvent.setup();
    const { onClose } = renderDialog({ kind: 'new', projectId: 1, milestoneId: null });
    await user.click(await screen.findByRole('button', { name: /^마감/ }));
    expect(screen.getByRole('dialog', { name: '마감' })).toBeInTheDocument();

    // When
    await user.keyboard('{Escape}');

    // Then
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '마감' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog', { name: '새 이슈' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('다른 탭이 사이에 마일스톤을 닫았으면 폼을 연 채 코드에 맞는 문구로 알린다', async () => {
    // Given
    const user = userEvent.setup();
    server.use(
      http.post('/api/issues', () =>
        HttpResponse.json({ code: 'MILESTONE_CLOSED', message: 'closed' }, { status: 409 }),
      ),
    );
    const { onClose } = renderDialog({ kind: 'new', projectId: 1, milestoneId: 7 });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), '표지 비율 통일');

    // When
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    // Then
    expect(
      await screen.findByText('닫힌 마일스톤에는 이슈를 넣을 수 없습니다.'),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('이슈 수정', () => {
  test('어느 이슈인지 알 수 있도록 머리줄에 프로젝트와 번호를 보이고 열 때 이슈를 새로 받는다', async () => {
    // Given
    serveIssue(buildIssue());

    // When
    renderDialog({ kind: 'edit', issueId: 18 });

    // Then
    const dialog = await screen.findByRole('dialog', { name: '독서 기록 #18' });
    expect(within(dialog).getByRole('textbox', { name: '제목' })).toHaveValue(
      '상세 페이지 기록 버튼 개편',
    );
    expect(within(dialog).getByRole('combobox', { name: '상태' })).toHaveTextContent('In progress');
  });

  test('끝난 이슈는 다시 열기만 할 수 있도록 DONE이면 상태 메뉴에 Done과 To do만 있고 다른 칸은 잠긴다', async () => {
    // Given
    const user = userEvent.setup();
    serveIssue(buildIssue({ status: 'DONE', closedAt: '2026-10-21T00:00:00.000Z' }));
    renderDialog({ kind: 'edit', issueId: 18 });

    expect(await screen.findByRole('textbox', { name: '제목' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: '마일스톤' })).toBeDisabled();

    // When
    await user.click(screen.getByRole('combobox', { name: '상태' }));

    // Then
    const names = (await screen.findAllByRole('option')).map((option) => option.textContent);
    expect(names).toEqual(['To do', 'Done']);
  });

  test('닫힌 마일스톤의 이슈는 다시 열 수 없으므로 상태도 잠기고, 마일스톤 관리로 가는 안내와 [닫기]만 보인다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', milestoneId: 9 }));

    // When
    renderDialog({ kind: 'edit', issueId: 18 });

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
    const { onClose } = renderDialog({ kind: 'edit', issueId: 18 });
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
    renderDialog({ kind: 'edit', issueId: 18 });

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
    const { onClose } = renderDialog({ kind: 'edit', issueId: 18 });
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
    renderDialog({ kind: 'edit', issueId: 18 });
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
    const { onClose } = renderDialog({ kind: 'edit', issueId: 18 });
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
    const { onClose } = renderDialog({ kind: 'edit', issueId: 18 });
    await user.type(await screen.findByRole('textbox', { name: '제목' }), ' 더함');

    // When
    await user.click(screen.getByRole('button', { name: '취소' }));

    // Then
    expect(onClose).toHaveBeenCalled();
  });
});

interface OpenerHarnessProps {
  target: IssueFormTarget;
}

/**
 * 이슈 상자의 행처럼 버튼을 눌러 폼을 연다 (연 버튼에 포커스가 있는 채로 창이 뜸).
 */
function OpenerHarness({ target }: OpenerHarnessProps) {
  const [openTarget, setOpenTarget] = useState<IssueFormTarget | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpenTarget(target)}
      >
        이슈 열기
      </button>
      <IssueFormDialog
        target={openTarget}
        onClose={() => setOpenTarget(null)}
      />
    </>
  );
}

/**
 * 버튼을 눌러 이슈 폼을 연다.
 */
async function openFromButton(target: IssueFormTarget) {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <OpenerHarness target={target} />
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
  test('제목을 고칠 수 없는 끝난 이슈도 키보드로 폼을 다룰 수 있도록 포커스가 창 안에서 시작한다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', closedAt: '2026-10-21T00:00:00.000Z' }));

    // When
    await openFromButton({ kind: 'edit', issueId: 18 });

    // Then
    expect(await screen.findByRole('textbox', { name: '제목' })).toBeDisabled();
    await waitFor(expectFocusInDialog);
  });

  test('닫힌 마일스톤의 이슈도 [닫기]까지 키보드로 갈 수 있도록 포커스가 창 안에서 시작한다', async () => {
    // Given
    serveIssue(buildIssue({ status: 'DONE', milestoneId: 9 }));

    // When
    await openFromButton({ kind: 'edit', issueId: 18 });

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
    await openFromButton({ kind: 'edit', issueId: 18 });

    // Then
    expect(await screen.findByText('이슈를 불러오는 중')).toBeInTheDocument();
    await waitFor(expectFocusInDialog);
    gate.release();
  });

  test('고칠 수 있는 이슈는 바로 제목을 고치도록 포커스가 제목 칸으로 간다', async () => {
    // Given
    serveIssue(buildIssue());

    // When
    await openFromButton({ kind: 'edit', issueId: 18 });

    // Then
    const title = await screen.findByRole('textbox', { name: '제목' });
    await waitFor(() => expect(title).toHaveFocus());
  });
});
