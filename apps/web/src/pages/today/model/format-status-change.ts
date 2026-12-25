import type { IssueStatus } from '@lokibench/shared/domain';

import { ISSUE_STATUS_LABEL } from '@/entities/issue/model/constant';

/**
 * 그날 거쳐 온 상태를 변화 글자로 적는다.
 *
 * - 보통은 첫 상태와 끝 상태만 적는다 (To do → In review)
 * - 첫 상태와 끝 상태가 같으면 제자리로 돌아온 까닭이 보이게 거쳐 온 상태를 모두 적는다
 *
 * @param statuses 그날 거쳐 온 상태 (첫 칸이 첫 상태, 끝 칸이 끝 상태)
 * @returns 화살표로 이은 상태 이름
 */
export function formatStatusChange(statuses: IssueStatus[]): string {
  const first = statuses[0];
  const last = statuses.at(-1);
  const shown = first === last ? statuses : [first, last];

  return shown.flatMap((status) => (status ? [ISSUE_STATUS_LABEL[status]] : [])).join(' → ');
}
