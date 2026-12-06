import { useQuery } from '@tanstack/react-query';
import { matchPath, useLocation } from 'react-router';

import { milestoneQueries } from '@/entities/milestone/api/query-options';
import { parseUrlId } from '@/shared/lib/parse-url-id';

// 마일스톤 상세 주소 (new는 상세가 아니라 만들기 화면)
const MILESTONE_DETAIL_PATH = '/milestones/:milestoneId';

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
  const detailId = parseUrlId(detailMatch?.params.milestoneId);

  // 상세 화면이 받아 둔 값만 읽고 사이드바가 따로 받지는 않음 (상세가 아니면 쓰지 않는 자리 키)
  const { data: detailProjectId } = useQuery({
    ...milestoneQueries.detail(detailId ?? 0),
    enabled: false,
    select: (milestone) => milestone.projectId,
  });

  // 프로젝트 화면은 그 프로젝트
  const projectMatch = matchPath('/projects/:projectId', pathname);
  if (projectMatch) return parseUrlId(projectMatch.params.projectId);

  // 마일스톤 상세는 그 마일스톤의 프로젝트
  if (detailId !== undefined) return detailProjectId;

  // 마일스톤 관리와 만들기는 주소에 실린 프로젝트
  const isMilestonesPage =
    matchPath('/milestones', pathname) !== null || matchPath('/milestones/new', pathname) !== null;
  if (isMilestonesPage) return parseUrlId(new URLSearchParams(search).get('project'));

  return undefined;
}
