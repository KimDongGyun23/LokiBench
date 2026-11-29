import type { Project } from '@lokibench/shared/contracts';

import { Select } from '@/components/Select';
import { ProjectColorDot } from '@/domains/projects/ProjectColorDot';

interface ProjectSelectProps {
  projects: Project[];
  selectedProjectId: number;
  onChange: (projectId: number) => void;
}

/**
 * 프로젝트 하나를 고르는 드롭다운을 그린다.
 *
 * - 항목은 색 점과 이름이다
 * - 폭은 감싼 요소가 정한다
 *
 * @param props.projects 고를 수 있는 프로젝트
 * @param props.selectedProjectId 지금 고른 프로젝트 id
 * @param props.onChange 다른 프로젝트를 골랐을 때 부를 함수
 */
export function ProjectSelect({ projects, selectedProjectId, onChange }: ProjectSelectProps) {
  return (
    <Select
      label="프로젝트"
      value={String(selectedProjectId)}
      options={projects.map((project) => ({
        value: String(project.id),
        label: project.name,
        leading: <ProjectColorDot color={project.color} />,
      }))}
      onChange={(value) => onChange(Number(value))}
    />
  );
}
