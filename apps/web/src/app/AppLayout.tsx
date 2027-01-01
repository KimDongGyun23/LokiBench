import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';

import {
  IssueDialogContext,
  type IssueDialogControls,
  type IssueDialogTarget,
} from '@/entities/issue/model/issue-dialog';
import { readLastCreatedProjectId } from '@/entities/issue/model/last-created-project';
import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { toMilestone } from '@/entities/milestone/lib/to-milestone';
import { projectQueries } from '@/entities/project/api/query-options';
import { CommandPalette } from '@/features/command-palette/ui/CommandPalette';
import { Toaster } from '@/shared/ui/toast/Toaster';

import { IssueDialogHost } from './IssueDialogHost';
import { resolveNewIssueTarget } from './resolve-new-issue-target';
import { Sidebar } from './Sidebar';
import { useGlobalShortcuts } from './useGlobalShortcuts';

// 열어 둔 이슈 창과 그 창을 연 자리 (주소 이동 하나하나를 가리는 키)
interface OpenedIssueDialog {
  target: IssueDialogTarget;
  locationKey: string;
}

/**
 * 모든 화면이 함께 쓰는 틀을 그린다.
 *
 * - 이슈 창은 여기 하나만 두고, 화면은 useIssueDialog로 연다
 * - 팔레트와 전역 단축키(C, ⌘K)도 여기 둔다
 * - 이슈 창과 팔레트를 이어서 열어도, 닫으면 처음 창을 열기 전에 있던 곳으로 포커스가 돌아간다
 * - 이슈 창과 팔레트는 연 자리에서만 열려 있다 (뒤로 가기처럼 주소가 옮겨지면 닫히고, 돌아와도 다시 뜨지 않음)
 */
export function AppLayout() {
  const { pathname, key: locationKey } = useLocation();
  const queryClient = useQueryClient();
  const mainRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [openedIssueDialog, setOpenedIssueDialog] = useState<OpenedIssueDialog | null>(null);
  // 팔레트를 연 자리 (닫혀 있으면 null)
  const [paletteLocationKey, setPaletteLocationKey] = useState<string | null>(null);

  // 연 자리를 떠났으면 닫음 (가리기만 하면 그 자리로 돌아왔을 때 다시 뜸)
  if (openedIssueDialog !== null && openedIssueDialog.locationKey !== locationKey) {
    setOpenedIssueDialog(null);
  }
  if (paletteLocationKey !== null && paletteLocationKey !== locationKey) {
    setPaletteLocationKey(null);
  }

  // 창을 닫을 때 돌아갈 곳을 적어 둠 (창 안에서 다음 창을 이어 열면 처음 적은 곳을 그대로 둠)
  const rememberReturnFocus = useCallback(() => {
    const { activeElement } = document;
    if (!(activeElement instanceof HTMLElement) || activeElement.closest('[role="dialog"]')) return;
    returnFocusRef.current = activeElement;
  }, []);

  const issueDialogControls = useMemo<IssueDialogControls>(
    () => ({
      open: (target) => {
        rememberReturnFocus();
        setOpenedIssueDialog({ target, locationKey });
      },
      close: () => setOpenedIssueDialog(null),
    }),
    [locationKey, rememberReturnFocus],
  );

  // 지금 화면에 맞는 프로젝트와 마일스톤을 고른 새 이슈 창을 엶 (프로젝트가 없으면 열지 않음)
  const createIssue = () => {
    const target = resolveNewIssueTarget({
      pathname,
      projects: queryClient.getQueryData(projectQueries.list().queryKey) ?? [],
      // 캐시에는 서버가 준 모양이 있어서 화면이 쓰는 모양으로 바꿔 넘김
      readMilestone: (milestoneId) => {
        const response = queryClient.getQueryData(milestoneQueries.detail(milestoneId).queryKey);
        return response && toMilestone(response);
      },
      lastCreatedProjectId: readLastCreatedProjectId(),
    });
    if (target !== null) issueDialogControls.open(target);
  };

  useGlobalShortcuts({
    onCreateIssue: createIssue,
    // 팔레트를 열면 이슈 창은 닫음 (쓰던 값은 버림)
    onTogglePalette: () => {
      rememberReturnFocus();
      issueDialogControls.close();
      setPaletteLocationKey((openedKey) => (openedKey === null ? locationKey : null));
    },
  });

  // 본문 요소는 화면이 바뀌어도 그대로 남아서, 주소가 바뀔 때 스크롤을 직접 맨 위로 돌림
  useEffect(() => {
    const main = mainRef.current;
    if (main === null) return;

    main.scrollTop = 0;
  }, [pathname]);

  return (
    <IssueDialogContext value={issueDialogControls}>
      <div className="flex h-dvh">
        <Sidebar />
        <main
          ref={mainRef}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto pt-5"
        >
          <Outlet />
        </main>
        <Toaster />
      </div>
      <IssueDialogHost
        target={openedIssueDialog?.locationKey === locationKey ? openedIssueDialog.target : null}
        onClose={issueDialogControls.close}
        returnFocusRef={returnFocusRef}
      />
      <CommandPalette
        open={paletteLocationKey === locationKey}
        onClose={() => setPaletteLocationKey(null)}
        onCreateIssue={createIssue}
        returnFocusRef={returnFocusRef}
      />
    </IssueDialogContext>
  );
}
