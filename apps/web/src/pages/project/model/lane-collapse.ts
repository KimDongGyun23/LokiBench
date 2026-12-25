import { z } from 'zod';

import type { LaneKey } from './board-lanes';

// 레인 키 (미지정 또는 m{마일스톤 id}, 글자 틀은 숫자의 범위를 보지 않아 id가 양수인지 따로 봄)
const laneKeySchema = z.union([
  z.literal('none'),
  z.templateLiteral(['m', z.number().int()]).refine((key) => Number(key.slice(1)) > 0),
]);

// 저장한 접힌 레인 키 배열
const collapsedLanesSchema = z.array(laneKeySchema);

// 다른 화면이 주소 이동에 실어 보내는 "이 레인을 펼쳐서 열기" 요청
const expandLaneStateSchema = z.object({ expandLane: laneKeySchema });

/**
 * 주소 이동에 실린 값에서 펼쳐서 열 레인을 읽는다.
 *
 * @param state 주소 이동에 실린 값 (모양을 모름)
 * @returns 펼칠 레인 키, 요청이 없거나 모양이 다르면 null
 */
export function readExpandLane(state: unknown): LaneKey | null {
  const parsed = expandLaneStateSchema.safeParse(state);
  return parsed.success ? parsed.data.expandLane : null;
}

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
 * - 저장소를 쓸 수 없으면(가득 참, 막힘) 저장하지 않고 넘어가서 이번 화면에서만 기억한다
 *
 * @param params.projectId 프로젝트 id
 * @param params.lanes 접힌 레인 키
 */
export function writeCollapsedLanes({ projectId, lanes }: WriteCollapsedLanesParams): void {
  try {
    localStorage.setItem(toStorageKey(projectId), JSON.stringify([...lanes]));
  } catch {
    // 접힘은 화면에 이미 반영됐으므로 저장 실패는 알리지 않음
  }
}
