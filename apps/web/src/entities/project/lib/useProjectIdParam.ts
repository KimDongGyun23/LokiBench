import { useParams } from 'react-router';

import { parseUrlId } from '@/shared/lib/parse-url-id';

/**
 * 주소의 프로젝트 id 조각(`:projectId`)을 숫자로 읽는다.
 *
 * @returns 프로젝트 id, 양의 정수 표기가 아니면 undefined
 */
export function useProjectIdParam(): number | undefined {
  const { projectId } = useParams();
  return parseUrlId(projectId);
}
