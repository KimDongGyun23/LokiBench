import { createContext, use } from 'react';

// 열 이슈 창 (새 이슈면 처음 고를 프로젝트와 마일스톤, 수정이면 이슈 id)
export type IssueDialogTarget =
  | { kind: 'new'; projectId: number; milestoneId: number | null }
  | { kind: 'edit'; issueId: number };

// 이슈 창을 여닫는 길
export interface IssueDialogControls {
  open: (target: IssueDialogTarget) => void;
  close: () => void;
}

// 앱 틀이 채워 넣는 이슈 창의 여닫는 길 (창은 앱 틀에 하나만 있음)
export const IssueDialogContext = createContext<IssueDialogControls | null>(null);

/**
 * 앱 틀에 하나 있는 이슈 창을 여닫는 길을 준다.
 *
 * - 창은 한 번에 하나만 열려서, 열려 있을 때 다른 것을 열면 앞의 것이 닫힌다
 * - 앱 틀 밖에서 부르면 던진다
 *
 * @returns 여는 함수와 닫는 함수
 */
export function useIssueDialog(): IssueDialogControls {
  const controls = use(IssueDialogContext);
  if (controls === null) throw new Error('이슈 창은 앱 틀 안에서만 열 수 있음');

  return controls;
}
