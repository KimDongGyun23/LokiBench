import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';

import {
  IssueDialogContext,
  type IssueDialogControls,
  type IssueDialogTarget,
} from '@/entities/issue/model/issue-dialog';
import { Toaster } from '@/shared/ui/toast/Toaster';

import { IssueDialogHost } from './IssueDialogHost';
import { Sidebar } from './Sidebar';

// 열어 둔 이슈 창과 그 창을 연 자리 (주소 이동 하나하나를 가리는 키)
interface OpenedIssueDialog {
  target: IssueDialogTarget;
  locationKey: string;
}

/**
 * 모든 화면이 함께 쓰는 틀을 그린다.
 *
 * - 이슈 창은 여기 하나만 두고, 화면은 useIssueDialog로 연다
 * - 이슈 창은 연 자리에서만 열려 있다 (뒤로 가기처럼 주소가 옮겨지면 닫히고, 돌아와도 다시 뜨지 않음)
 */
export function AppLayout() {
  const { pathname, key: locationKey } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [openedIssueDialog, setOpenedIssueDialog] = useState<OpenedIssueDialog | null>(null);

  // 연 자리를 떠났으면 닫음 (가리기만 하면 그 자리로 돌아왔을 때 다시 뜸)
  if (openedIssueDialog !== null && openedIssueDialog.locationKey !== locationKey) {
    setOpenedIssueDialog(null);
  }

  const issueDialogControls = useMemo<IssueDialogControls>(
    () => ({
      open: (target) => setOpenedIssueDialog({ target, locationKey }),
      close: () => setOpenedIssueDialog(null),
    }),
    [locationKey],
  );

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
      />
    </IssueDialogContext>
  );
}
