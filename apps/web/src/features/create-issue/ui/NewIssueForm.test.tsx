import type { Issue, Milestone, Project } from '@lokibench/shared/contracts';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useRef, useState } from 'react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';

import { createQueryClient } from '@/shared/api/query-client';
import { FormDialog } from '@/shared/ui/FormDialog';
import { Toaster } from '@/shared/ui/toast/Toaster';
import { server } from '@/test/server';

import { NewIssueForm } from './NewIssueForm';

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

interface NewIssueTarget {
  projectId: number;
  milestoneId: number | null;
}

/**
 * 여는 쪽처럼 창에 새 이슈 폼을 띄우고, 닫으면 폼을 내린다.
 */
function DialogHarness({ target, onClose }: { target: NewIssueTarget; onClose: () => void }) {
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
      <NewIssueForm
        projectId={target.projectId}
        milestoneId={target.milestoneId}
        onClose={handleClose}
      />
    </FormDialog>
  );
}

/**
 * 새 이슈 폼을 앱과 같은 조회 캐시, 라우터, 토스트와 함께 연다.
 */
function renderDialog(target: NewIssueTarget) {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <DialogHarness
          target={target}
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
    renderDialog({ projectId: 1, milestoneId: 7 });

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
    renderDialog({ projectId: 1, milestoneId: 7 });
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
    renderDialog({ projectId: 1, milestoneId: null });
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
    const { onClose } = renderDialog({ projectId: 1, milestoneId: 7 });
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
    renderDialog({ projectId: 1, milestoneId: null });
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
    const { onClose } = renderDialog({ projectId: 1, milestoneId: null });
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
    const { onClose } = renderDialog({ projectId: 1, milestoneId: 7 });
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
