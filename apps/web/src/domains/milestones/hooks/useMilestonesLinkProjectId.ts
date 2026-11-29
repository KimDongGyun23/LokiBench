import { useQuery } from '@tanstack/react-query';
import { matchPath, useLocation } from 'react-router';

import { milestoneQueries } from '@/domains/milestones/query-options';

// 주소의 id로 받아들이는 표기 (앞자리가 0이 아닌 양의 정수)
const ID_PATTERN = /^[1-9]\d*$/;

// 마일스톤 상세 주소 (new는 상세가 아니라 만들기 화면)
const MILESTONE_DETAIL_PATH = '/milestones/:milestoneId';

/**
 * 주소 조각을 id 숫자로 읽는다.
 *
 * - 01, 1.0, 1e0처럼 같은 숫자로 읽히는 다른 표기는 받지 않는다
 *
 * @param text 주소의 id 조각이나 `?project=` 값 (없으면 null 또는 undefined)
 * @returns id 숫자, 양의 정수 표기가 아니면 undefined
 */
function toId(text: string | null | undefined): number | undefined {
  const isIdText = typeof text === 'string' && ID_PATTERN.test(text);

  // 양의 정수 표기가 아니면 id로 보지 않음
  if (!isIdText) return undefined;
  return Number(text);
}

/**
 * 사이드바 "마일스톤 관리" 링크에 실을 프로젝트를 지금 주소에서 정한다.
 *
 * - 프로젝트 화면이면 그 프로젝트
 * - 마일스톤 관리와 만들기 화면이면 주소의 `?project=`
 * - 마일스톤 상세면 이미 받아 둔 그 마일스톤의 프로젝트 (받기 전이면 없음)
 * - 그 밖의 화면은 없음 (마일스톤 관리가 첫 프로젝트를 고름)
 *
 * @returns 링크에 실을 프로젝트 id, 없으면 undefined
 */
export function useMilestonesLinkProjectId(): number | undefined {
  const { pathname, search } = useLocation();

  const detailMatch = matchPath(MILESTONE_DETAIL_PATH, pathname);
  const detailId = toId(detailMatch?.params.milestoneId);

  // 상세 화면이 받아 둔 값만 읽고 사이드바가 따로 받지는 않음 (상세가 아니면 쓰지 않는 자리 키)
  const { data: detailProjectId } = useQuery({
    ...milestoneQueries.detail(detailId ?? 0),
    enabled: false,
    select: (milestone) => milestone.projectId,
  });

  // 프로젝트 화면은 그 프로젝트
  const projectMatch = matchPath('/projects/:projectId', pathname);
  if (projectMatch) return toId(projectMatch.params.projectId);

  // 마일스톤 상세는 그 마일스톤의 프로젝트
  if (detailId !== undefined) return detailProjectId;

  // 마일스톤 관리와 만들기는 주소에 실린 프로젝트
  const isMilestonesPage =
    matchPath('/milestones', pathname) !== null || matchPath('/milestones/new', pathname) !== null;
  if (isMilestonesPage) return toId(new URLSearchParams(search).get('project'));

  return undefined;
}
