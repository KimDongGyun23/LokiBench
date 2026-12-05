// 프로젝트 색 이름마다 화면에 칠할 실제 색 (적은 순서대로 새 프로젝트에 자동 배정)
export const PROJECT_COLORS = {
  indigo: '#a5b4fc',
  sky: '#a8d5fe',
  teal: '#b7e4cc',
  violet: '#cbb6e4',
  rose: '#ff9595',
  orange: '#ffc895',
} as const;
export type ProjectColor = keyof typeof PROJECT_COLORS;

// 프로젝트 색 이름 목록 (PROJECT_COLORS에 적은 순서)
export const PROJECT_COLOR_NAMES = Object.keys(PROJECT_COLORS).filter(
  (name): name is ProjectColor => name in PROJECT_COLORS,
);

// 프로젝트 규칙을 어겼을 때 알리는 오류 코드
export const PROJECT_ERROR_CODES = ['PROJECT_NOT_FOUND', 'PROJECT_NAME_TAKEN'] as const;
export type ProjectErrorCode = (typeof PROJECT_ERROR_CODES)[number];

// 프로젝트 이름 최대 길이 (사이드바에서 말줄임으로 버틸 수 있는 기준)
export const PROJECT_NAME_MAX_LENGTH = 40;
