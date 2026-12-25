import { readdirSync } from 'node:fs';

import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const NO_FC_IMPORT = {
  name: 'react',
  importNames: ['FC', 'FunctionComponent'],
  message: 'Props interface를 인자에 직접 붙임 (code-convention)',
};

// 플러그인을 한 곳에서 켜려고 dayjs는 앱의 설정 파일에서만 직접 가져옴
const WEB_DAYJS_SETUP_FILE = 'apps/web/src/shared/lib/dayjs.ts';
const API_DAYJS_SETUP_FILE = 'apps/api/src/utils/dayjs.ts';
const NO_DAYJS_IMPORT = {
  name: 'dayjs',
  message: 'dayjs는 앱의 설정 파일에서 가져옴 (web: @/shared/lib/dayjs, api: @/utils/dayjs)',
};

// web 화면은 시각이 Date인 엔티티 model의 타입을 씀 (계약 타입은 시각이 문자열)
const NO_CONTRACT_ENTITY_TYPES = {
  name: '@lokibench/shared/contracts',
  importNames: ['Issue', 'Milestone', 'Project'],
  message:
    '화면은 엔티티 model의 타입을 씀 (@/entities/<엔티티>/model). 계약 타입은 엔티티와 테스트만 가져옴',
};

// web 폴더 방향: app -> pages -> features -> entities -> shared. 같은 층끼리는 가져오지 않음
// 한 폴더 안은 ./ 로만 가져오고, 다른 폴더는 @/ 경로로 가져와야 규칙이 걸림
// 한 조각 안에서 다른 하위 폴더(ui, api, model, lib)는 @/<층>/<조각>/ 경로로 가져옴
// import()는 이 규칙이 검사하지 않으므로 지연 로딩은 맨 위 층인 app/에서만 함
// 화면이 계약 타입을 그대로 받는 자리(엔티티, 테스트)는 isBoundary로 계약 타입을 열어 둠
// dayjs 설정 파일은 isDayjsSetup으로 dayjs 직접 가져오기만 열어 둠 (방향 규칙은 그대로 걸림)
function webLayerRule(patterns, { isBoundary = false, isDayjsSetup = false } = {}) {
  const paths = [NO_FC_IMPORT];
  if (!isDayjsSetup) paths.push(NO_DAYJS_IMPORT);
  if (!isBoundary) paths.push(NO_CONTRACT_ENTITY_TYPES);
  return ['error', { paths, patterns }];
}

// 공용 코드가 가져오지 못하는 경로
const WEB_SHARED_PATTERNS = [
  {
    regex: '^(@/|(\\./)*(\\.\\./)+)(app|pages|features|entities)(/|$)',
    message: '공용 코드는 엔티티, 기능, 화면을 모름',
  },
];

// 테스트와 테스트 데이터는 서버 응답 모양(계약 타입)을 직접 만듦
const WEB_TEST_FILES = ['**/*.test.{ts,tsx}', '**/test-data.ts'];

/**
 * web 한 조각의 가져오기 규칙을 만든다. 테스트 파일에는 계약 타입만 더 열어 준다.
 *
 * @param dir 조각 폴더 (apps/web/src 아래 경로)
 * @param patterns 그 조각이 가져오지 못하는 경로 규칙
 * @param options.isBoundary 테스트가 아닌 파일도 계약 타입을 가져와도 되는지
 * @returns 설정 블록 둘 (전체 파일, 테스트 파일)
 */
function webSliceConfigs(dir, patterns, { isBoundary = false } = {}) {
  return [
    {
      files: [`apps/web/src/${dir}/**/*.{ts,tsx}`],
      rules: { 'no-restricted-imports': webLayerRule(patterns, { isBoundary }) },
    },
    {
      files: WEB_TEST_FILES.map((testFile) => `apps/web/src/${dir}/${testFile}`),
      rules: { 'no-restricted-imports': webLayerRule(patterns, { isBoundary: true }) },
    },
  ];
}

const NO_PARENT_RELATIVE = {
  regex: '^(\\./)*\\.\\./',
  message: '다른 폴더는 @/ 경로로 가져옴 (방향 규칙 검사용)',
};

/**
 * web src 아래 한 층의 하위 폴더 이름을 읽는다.
 *
 * @param layer 층 폴더 이름
 * @returns 하위 폴더 이름 목록
 */
function listWebSlices(layer) {
  return readdirSync(new URL(`./apps/web/src/${layer}`, import.meta.url), {
    withFileTypes: true,
  }).flatMap((entry) => (entry.isDirectory() ? [entry.name] : []));
}

// 엔티티 폴더 이름 (새 엔티티를 만들면 규칙이 저절로 붙음)
const WEB_ENTITIES = listWebSlices('entities');

// 기능 폴더 이름 (새 기능을 만들면 규칙이 저절로 붙음)
const WEB_FEATURES = listWebSlices('features');

// 페이지 폴더 이름 (새 페이지를 만들면 규칙이 저절로 붙음)
const WEB_PAGES = listWebSlices('pages');

export default defineConfig(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/.turbo/',
      '**/coverage/',
      'docs/',
      '.superpowers/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      // code-convention: 타입 단언 대신 타입 가드 (as const는 허용됨)
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // 반환값 없는 호출을 화살표 함수 한 줄로 쓰는 것은 허용함
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      // code-convention: 컴포넌트에 FC 타입을 쓰지 않음
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_FC_IMPORT, NO_DAYJS_IMPORT],
        },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/api/**/*.ts', 'packages/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      // Nest 모듈은 데코레이터만 있는 빈 클래스
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },
  {
    // 3층 분리: 계약(HTTP 모양)은 controller와 응답 변환만 알고, service와 repository는 도메인 타입만 씀
    files: ['apps/api/src/modules/**/*.ts'],
    ignores: ['**/*.controller.ts', '**/*.response.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@lokibench/shared/contracts',
              message:
                '도메인 타입은 같은 모듈의 *.model.ts에서 가져오고, 계약 변환은 controller와 *.response.ts에서 함',
            },
            NO_DAYJS_IMPORT,
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
    rules: {
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  // 페이지마다 다른 페이지는 막고 자기 페이지 경로만 열어 둠
  WEB_PAGES.flatMap((page) =>
    webSliceConfigs(`pages/${page}`, [
      {
        regex: `^@/(app|pages(/(?!${page}/)|$))`,
        message:
          '페이지는 자기 페이지, 기능, 엔티티, 공용만 가져옴. 두 페이지가 함께 쓰면 features, entities, shared로 내림',
      },
      NO_PARENT_RELATIVE,
    ]),
  ),
  // 기능마다 다른 기능은 막고 자기 기능 경로만 열어 둠 (여러 화면이 함께 쓰는 사용자 행동 하나)
  WEB_FEATURES.flatMap((feature) =>
    webSliceConfigs(`features/${feature}`, [
      {
        regex: `^@/(app|pages|features(/(?!${feature}/)|$))`,
        message: '기능은 자기 기능, 엔티티, 공용만 가져옴. 기능끼리 합치는 일은 페이지에서 함',
      },
      NO_PARENT_RELATIVE,
    ]),
  ),
  // 엔티티마다 다른 엔티티는 막고 자기 엔티티 경로만 열어 둠 (서버 응답을 화면용 타입으로 바꾸는 자리라 계약 타입을 가져옴)
  WEB_ENTITIES.flatMap((entity) =>
    webSliceConfigs(
      `entities/${entity}`,
      [
        {
          regex: `^@/(app|pages|features|entities(/(?!${entity}/)|$))`,
          message:
            '엔티티는 공용과 자기 엔티티만 가져옴. 다른 엔티티와 합치는 일은 페이지나 기능에서 함',
        },
        NO_PARENT_RELATIVE,
      ],
      { isBoundary: true },
    ),
  ),
  {
    files: ['apps/web/src/shared/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': webLayerRule(WEB_SHARED_PATTERNS) },
  },
  {
    // app은 맨 위 층이라 방향 제한은 없고, 화면이므로 계약 타입만 막음 (테스트는 서버 응답을 직접 만듦)
    files: ['apps/web/src/app/**/*.{ts,tsx}'],
    ignores: WEB_TEST_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NO_FC_IMPORT, NO_DAYJS_IMPORT, NO_CONTRACT_ENTITY_TYPES] },
      ],
    },
  },
  {
    files: [WEB_DAYJS_SETUP_FILE],
    rules: {
      'no-restricted-imports': webLayerRule(WEB_SHARED_PATTERNS, { isDayjsSetup: true }),
    },
  },
  {
    files: [API_DAYJS_SETUP_FILE],
    rules: {
      'no-restricted-imports': ['error', { paths: [NO_FC_IMPORT] }],
    },
  },
  prettier,
);
