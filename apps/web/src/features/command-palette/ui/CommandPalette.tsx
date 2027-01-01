import { useMutation, useQuery } from '@tanstack/react-query';
import { Dialog } from 'radix-ui';
import { type KeyboardEvent, type RefObject, useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { issueMutations } from '@/entities/issue/api/mutation-options';
import { issueQueries } from '@/entities/issue/api/query-options';
import { toIssueErrorMessage } from '@/entities/issue/lib/to-issue-error-message';
import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';
import { useIssueDialog } from '@/entities/issue/model/issue-dialog';
import { IssueNumber } from '@/entities/issue/ui/IssueNumber';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { isMilestoneClosed } from '@/entities/milestone/lib/is-milestone-closed';
import { toMilestoneKey } from '@/entities/milestone/lib/milestone-key';
import { projectQueries } from '@/entities/project/api/query-options';
import { ProjectColorDot } from '@/entities/project/ui/ProjectColorDot';
import {
  buildPaletteItems,
  type PaletteGroup,
  type PaletteItem,
} from '@/features/command-palette/model/build-palette-items';
import { cn } from '@/shared/lib/cn';
import { notify } from '@/shared/ui/toast/notify';

// 새 이슈 창을 여는 단축키 (동작 줄 오른쪽에 보임)
const CREATE_ISSUE_KEY = 'C';

/**
 * 누르고 있는 Enter를 뗄 때까지, 되풀이되는 입력이 뒤 화면의 버튼을 누르지 않게 막는다.
 *
 * - 팔레트가 닫히면 포커스가 열기 전에 있던 버튼으로 돌아가고, 브라우저는 되풀이되는 Enter마다 그 버튼을 누른다
 * - 팔레트 안쪽은 이때 이미 사라져서 window에서 듣는다
 */
function blockHeldEnter() {
  const handleKeyDown = (event: globalThis.KeyboardEvent) => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
  };
  const handleKeyUp = (event: globalThis.KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    window.removeEventListener('keydown', handleKeyDown, true);
    window.removeEventListener('keyup', handleKeyUp, true);
  };

  window.addEventListener('keydown', handleKeyDown, true);
  window.addEventListener('keyup', handleKeyUp, true);
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  // "새 이슈 만들기"를 골랐을 때 부를 함수
  onCreateIssue: () => void;
  // 닫을 때 포커스를 돌려줄 곳 (여는 쪽이 적어 둠)
  returnFocusRef: RefObject<HTMLElement | null>;
}

/**
 * 커맨드 팔레트. 어느 화면에서나 이슈와 마일스톤을 찾고, 이슈 상태를 바꾸고, 화면을 옮긴다.
 *
 * - 줄을 고르면 팔레트를 먼저 닫고 그 일을 한다
 *   - 이슈: 수정 창을 엶
 *   - 상태 바꾸기: 바로 저장하고 토스트로 알림
 *   - 마일스톤: 열렸으면 그 프로젝트 보드에서 그 레인을 펼치고, 닫혔으면 그 프로젝트를 고른 마일스톤 관리로 감
 * - 닫기는 ESC, 바깥 클릭이고, 닫으면 검색어와 선택을 버리고 열기 전에 있던 곳으로 포커스를 돌린다
 *
 * @param props.open 열려 있는지
 * @param props.onClose 팔레트를 닫을 때 부를 함수
 * @param props.onCreateIssue 새 이슈 만들기를 골랐을 때 부를 함수
 * @param props.returnFocusRef 닫을 때 포커스를 돌려줄 곳
 */
export function CommandPalette({
  open,
  onClose,
  onCreateIssue,
  returnFocusRef,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const { open: openIssueDialog } = useIssueDialog();
  // 저장이 끝나기 전에 팔레트 안쪽은 사라지므로 저장과 알림은 늘 남아 있는 여기서 함
  const { mutateAsync: updateIssue } = useMutation(issueMutations.update());

  const runItem = async (item: PaletteItem) => {
    onClose();

    switch (item.kind) {
      case 'create-issue':
        onCreateIssue();
        return;
      case 'navigate':
        void navigate(item.to);
        return;
      case 'issue':
        openIssueDialog({ kind: 'edit', issueId: item.issue.id });
        return;
      case 'milestone': {
        const { id, projectId } = item.milestone;
        if (isMilestoneClosed(item.milestone)) void navigate(`/milestones?project=${projectId}`);
        else void navigate(`/projects/${projectId}`, { state: { expandLane: toMilestoneKey(id) } });
        return;
      }
      case 'status': {
        const { issue, status } = item;
        try {
          await updateIssue({ issueId: issue.id, request: { status } });
          notify.success(
            `#${issue.number} 이슈를 ${ISSUE_STATUS_LABEL[status]} 상태로 옮겼습니다.`,
          );
        } catch (error) {
          notify.error(
            toIssueErrorMessage({
              error,
              fallback: '이슈를 저장하지 못했습니다. 다시 시도해 주세요.',
            }),
          );
        }
      }
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Dialog는 Dialog.Trigger로만 포커스를 돌려서, 트리거 없이 여는 팔레트는 직접 돌림
            event.preventDefault();
            returnFocusRef.current?.focus();
          }}
          className="bg-raised border-border fixed top-10 left-1/2 z-50 w-140 max-w-[calc(100%-32px)] -translate-x-1/2 overflow-hidden rounded-[14px] border shadow-[0_20px_60px_rgba(0,0,0,0.5)] outline-none"
        >
          <Dialog.Title className="sr-only">커맨드 팔레트</Dialog.Title>
          <PaletteBody onRun={(item) => void runItem(item)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface PaletteBodyProps {
  onRun: (item: PaletteItem) => void;
}

/**
 * 팔레트 안쪽. 검색칸과 결과 목록을 그리고 키보드로 줄을 고르게 한다.
 *
 * - 팔레트가 열릴 때마다 새로 만들어져서 검색어와 선택이 비어서 시작한다
 * - 목록은 여기서 받기 시작하고, 아직 받지 못한 목록의 줄은 결과에 없다 (동작과 화면 이동은 늘 있음)
 * - ↓ ↑는 끝에서 멈추고, 검색어를 바꾸면 선택이 첫 줄로 돌아간다
 * - 한글을 고르는 중 누른 Enter와 화살표는 무시한다
 *
 * @param props.onRun 고른 줄을 받는 함수
 */
function PaletteBody({ onRun }: PaletteBodyProps) {
  const listId = useId();
  const [query, setQuery] = useState('');
  // 고른 줄은 순서가 아니라 줄의 id로 기억함 (목록이 늦게 와 줄이 끼어들어도 고른 줄이 그대로임)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const { data: issues = null } = useQuery(issueQueries.listAll());
  const { data: milestones = [] } = useQuery(milestoneQueries.listAll());
  const { data: projects = [] } = useQuery(projectQueries.list());

  const items = buildPaletteItems({ query, issues, milestones, projects });
  // 고른 줄이 없거나 결과에서 사라졌으면 첫 줄
  const activeIndex = Math.max(
    0,
    items.findIndex(({ id }) => id === selectedItemId),
  );
  const toOptionId = (item: PaletteItem) => `${listId}-${item.id}`;
  const activeItem = items.at(activeIndex);
  const activeOptionId = activeItem && toOptionId(activeItem);

  // 묶음 머리를 그리도록 같은 묶음이 이어지는 줄끼리 모음 (줄마다 전체에서의 순서를 함께 둠)
  const sections: { group: PaletteGroup; rows: { item: PaletteItem; index: number }[] }[] = [];
  items.forEach((item, index) => {
    const lastSection = sections.at(-1);
    if (lastSection?.group === item.group) lastSection.rows.push({ item, index });
    else sections.push({ group: item.group, rows: [{ item, index }] });
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // 한글을 고르는 중의 키는 글자 확정에 쓰이므로 줄을 옮기거나 실행하지 않음
    // 사파리는 조합을 끝내는 Enter를 isComposing 없이 keyCode 229로 보내고, 이 경우를 가릴 다른 값이 없음
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const isImeKey = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
    if (isImeKey) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = Math.max(0, Math.min(items.length - 1, activeIndex + step));
      setSelectedItemId(items.at(nextIndex)?.id ?? null);
      return;
    }

    // 길게 눌러 되풀이되는 Enter로 같은 줄이 두 번 실행되지 않게 함
    if (event.key === 'Enter' && !event.repeat && activeItem !== undefined) {
      event.preventDefault();
      blockHeldEnter();
      onRun(activeItem);
    }
  };

  // 키보드로 옮긴 선택이 스크롤 밖에 있으면 보이게 함
  useEffect(() => {
    if (activeOptionId === undefined) return;
    document.getElementById(activeOptionId)?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  return (
    <>
      <input
        role="combobox"
        aria-label="검색"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={activeOptionId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder="이슈, 마일스톤 검색, 동작, 이동..."
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setSelectedItemId(null);
        }}
        onKeyDown={handleKeyDown}
        className="border-border placeholder:text-faint h-12 w-full border-b bg-transparent px-4 text-[15px] outline-none"
      />
      {items.length === 0 && <p className="text-faint px-4 py-3 text-[13px]">결과 없음</p>}
      {/* 낮은 창에서도 끝 줄까지 보이도록 창 위 여백, 검색칸, 아래 여백(105px)을 뺀 만큼만 씀 */}
      <div
        id={listId}
        role="listbox"
        aria-label="결과"
        className={cn(
          'max-h-[min(380px,calc(100dvh-105px))] overflow-y-auto',
          items.length > 0 && 'p-1.5',
        )}
      >
        {sections.map(({ group, rows }) => {
          const headingId = `${listId}-heading-${rows[0].item.id}`;

          return (
            <div
              key={headingId}
              role="group"
              aria-labelledby={headingId}
            >
              <div
                id={headingId}
                className="text-faint px-2.5 pt-2 pb-1 text-[11px]"
              >
                {group}
              </div>
              {rows.map(({ item, index }) => (
                <div
                  key={item.id}
                  id={toOptionId(item)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseMove={() => setSelectedItemId(item.id)}
                  onClick={() => onRun(item)}
                  className={cn(
                    'flex min-h-8 cursor-pointer scroll-mt-9 items-center gap-2 rounded-lg px-2.5 text-[13px]',
                    index === activeIndex && 'bg-muted',
                  )}
                >
                  <PaletteRow item={item} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}

interface PaletteRowProps {
  item: PaletteItem;
}

/**
 * 결과 한 줄의 내용을 줄의 종류에 맞게 그린다.
 *
 * @param props.item 그릴 줄
 */
function PaletteRow({ item }: PaletteRowProps) {
  switch (item.kind) {
    case 'create-issue':
      return (
        <>
          <span className="truncate">{item.label}</span>
          <kbd className="border-border text-muted-fg ml-auto shrink-0 rounded border px-1.5 font-sans text-[11px]">
            {CREATE_ISSUE_KEY}
          </kbd>
        </>
      );
    case 'navigate':
      return (
        <>
          {item.project !== null && <ProjectColorDot color={item.project.color} />}
          <span className="truncate">{item.label}</span>
        </>
      );
    case 'issue':
      return (
        <>
          <span className="text-muted-fg flex w-27.5 shrink-0 items-center gap-2">
            <ProjectColorDot color={item.project.color} />
            <IssueNumber number={item.issue.number} />
          </span>
          <span className="truncate">{item.issue.title}</span>
          <span className="text-faint ml-auto shrink-0 pl-2 text-[11px]">
            {ISSUE_STATUS_LABEL[item.issue.status]}
          </span>
        </>
      );
    case 'status':
      return (
        <span className="truncate">
          #{item.issue.number} 상태 → {ISSUE_STATUS_LABEL[item.status]}
        </span>
      );
    case 'milestone': {
      const { milestone, project, openIssueCount } = item;
      const openCountLabel = openIssueCount === null ? null : `열린 ${openIssueCount}`;

      return (
        <>
          <ProjectColorDot color={project.color} />
          <span
            aria-hidden
            className="text-muted-fg"
          >
            ◆
          </span>
          <span className="truncate">{milestone.title}</span>
          <span className="text-faint ml-auto shrink-0 pl-2 text-[11px]">
            {isMilestoneClosed(milestone) ? '닫힘' : openCountLabel}
          </span>
        </>
      );
    }
  }
}
