import { z } from 'zod';

import type { LaneKey } from './board-lanes';

// 저장한 접힌 레인 키 배열
const collapsedLanesSchema = z.array(
  z.union([z.literal('none'), z.templateLiteral(['m', z.number().int().positive()])]),
);

/**
 * 프로젝트의 레인 접힘을 기억하는 저장소 키를 만든다.
 */
function toStorageKey(projectId: number): string {
  return `lokibench.board.collapsed.${projectId}`;
}

/**
 * 프로젝트에서 접어 둔 레인을 읽는다.
 *
 * - 저장한 값이 없거나 읽지 못하는 값이면 모두 펼친 것으로 본다
 *
 * @param projectId 프로젝트 id
 * @returns 접힌 레인 키
 */
export function readCollapsedLanes(projectId: number): Set<LaneKey> {
  const stored = localStorage.getItem(toStorageKey(projectId));
  if (stored === null) return new Set();

  try {
    const parsed = collapsedLanesSchema.safeParse(JSON.parse(stored));
    return new Set(parsed.success ? parsed.data : []);
  } catch {
    return new Set();
  }
}

// 접힌 레인을 저장할 때 넘기는 값
interface WriteCollapsedLanesParams {
  projectId: number;
  lanes: Set<LaneKey>;
}

/**
 * 프로젝트에서 접어 둔 레인을 저장한다.
 *
 * @param params.projectId 프로젝트 id
 * @param params.lanes 접힌 레인 키
 */
export function writeCollapsedLanes({ projectId, lanes }: WriteCollapsedLanesParams): void {
  localStorage.setItem(toStorageKey(projectId), JSON.stringify([...lanes]));
}
