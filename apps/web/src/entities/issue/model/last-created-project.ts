import { parseUrlId } from '@/shared/lib/parse-url-id';

const STORAGE_KEY = 'lokibench.issue.last-created-project';

/**
 * 마지막으로 이슈를 만든 프로젝트를 읽는다.
 *
 * - 적어 둔 것이 없거나 프로젝트 id로 읽을 수 없는 값이면 없는 것으로 본다
 *
 * @returns 프로젝트 id, 없으면 null
 */
export function readLastCreatedProjectId(): number | null {
  return parseUrlId(localStorage.getItem(STORAGE_KEY)) ?? null;
}

/**
 * 방금 이슈를 만든 프로젝트를 적어 둔다. (다음 새 이슈가 같은 프로젝트로 열리게 함)
 *
 * - 저장소를 쓸 수 없는 브라우저에서는 적지 않고 넘어간다
 *
 * @param projectId 이슈를 만든 프로젝트 id
 */
export function writeLastCreatedProjectId(projectId: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(projectId));
  } catch {
    // 기억하지 못해도 이슈 만들기에는 지장이 없음
  }
}
