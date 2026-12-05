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

// web 폴더 방향: app -> screens -> features -> entities(domains) -> shared. 같은 층끼리는 가져오지 않음
// domains는 entities로 옮기는 중이라 같은 층으로 봄
// 한 폴더 안은 ./ 로만 가져오고, 다른 폴더는 @/ 경로로 가져와야 규칙이 걸림
// 도메인 안의 하위 폴더(hooks/ 등)만 자기 도메인을 @/domains/<도메인>/ 경로로 가져옴 (루트 파일끼리는 ./ 로 가져옴)
// 엔티티 안에서 다른 하위 폴더(ui, api, model, lib)는 @/entities/<엔티티>/ 경로로 가져옴
// import()는 이 규칙이 검사하지 않으므로 지연 로딩은 맨 위 층인 app/에서만 함
function webLayerRule(patterns) {
  return ['error', { paths: [NO_FC_IMPORT], patterns }];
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

// 도메인 폴더 이름 (새 도메인을 만들면 규칙이 저절로 붙음)
const WEB_DOMAINS = listWebSlices('domains');

// 엔티티 폴더 이름 (새 엔티티를 만들면 규칙이 저절로 붙음)
const WEB_ENTITIES = listWebSlices('entities');

// 기능 폴더 이름 (새 기능을 만들면 규칙이 저절로 붙음)
const WEB_FEATURES = listWebSlices('features');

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
          paths: [NO_FC_IMPORT],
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
    ignores: ['**/*.controller.ts', '**/*.mapper.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@lokibench/shared/contracts',
              message:
                '도메인 타입은 같은 모듈의 *.model.ts에서 가져오고, 계약 변환은 controller와 *.mapper.ts에서 함',
            },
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
  {
    files: ['apps/web/src/screens/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: '^@/(app|screens)(/|$)',
          message:
            '화면은 기능, 엔티티, 도메인, 공용만 가져옴. 두 화면이 함께 쓰면 features, entities, shared로 내림',
        },
        NO_PARENT_RELATIVE,
      ]),
    },
  },
  // 기능마다 다른 기능은 막고 자기 기능 경로만 열어 둠 (도메인 여럿을 합쳐 여러 화면이 함께 쓰는 동작)
  WEB_FEATURES.map((feature) => ({
    files: [`apps/web/src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: `^@/(app|screens|features(/(?!${feature}/)|$))`,
          message:
            '기능은 자기 기능, 엔티티, 도메인, 공용만 가져옴. 기능끼리 합치는 일은 화면에서 함',
        },
        NO_PARENT_RELATIVE,
      ]),
    },
  })),
  {
    files: ['apps/web/src/domains/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: '^@/(app|screens|features|domains|entities)(/|$)',
          message: '도메인은 공용만 가져옴. 다른 도메인과 합치는 일은 화면이나 기능에서 함',
        },
        NO_PARENT_RELATIVE,
      ]),
    },
  },
  // 도메인마다 자기 도메인 경로만 열어 둠 (하위 폴더가 @/domains/<자기 도메인>/ 으로 루트 파일을 가져옴)
  WEB_DOMAINS.map((domain) => ({
    files: [`apps/web/src/domains/${domain}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: `^@/(app|screens|features|entities|domains(/(?!${domain}/)|$))`,
          message:
            '도메인은 공용과 자기 도메인만 가져옴. 다른 도메인과 합치는 일은 화면이나 기능에서 함',
        },
        NO_PARENT_RELATIVE,
      ]),
    },
  })),
  // 엔티티마다 다른 엔티티는 막고 자기 엔티티 경로만 열어 둠
  WEB_ENTITIES.map((entity) => ({
    files: [`apps/web/src/entities/${entity}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: `^@/(app|screens|features|domains|entities(/(?!${entity}/)|$))`,
          message:
            '엔티티는 공용과 자기 엔티티만 가져옴. 다른 엔티티와 합치는 일은 화면이나 기능에서 함',
        },
        NO_PARENT_RELATIVE,
      ]),
    },
  })),
  {
    files: ['apps/web/src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': webLayerRule([
        {
          regex: '^(@/|(\\./)*(\\.\\./)+)(app|screens|features|entities|domains)(/|$)',
          message: '공용 코드는 엔티티, 도메인, 기능, 화면을 모름',
        },
      ]),
    },
  },
  prettier,
);
