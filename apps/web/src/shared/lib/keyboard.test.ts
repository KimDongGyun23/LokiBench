import { fireEvent } from '@testing-library/react';

import { blockHeldEnter, isSaveKey } from './keyboard';

// 키 입력을 만들 때 정하는 값
interface BuildKeyEventParams {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  target?: EventTarget;
}

/**
 * 테스트용 키 입력을 만든다.
 *
 * - 정하지 않으면 이름 없는 입력칸에서 눌린 것이다
 */
function buildKeyEvent({
  key,
  metaKey = false,
  ctrlKey = false,
  repeat = false,
  isComposing = false,
  target = document.createElement('input'),
}: BuildKeyEventParams) {
  return { key, metaKey, ctrlKey, repeat, target, nativeEvent: { isComposing } };
}

/**
 * 이름이 붙은 입력칸을 만든다.
 */
function buildInput(name: string) {
  const input = document.createElement('input');
  input.name = name;
  return input;
}

describe('저장 키', () => {
  test.each([
    ['⌘↵', { key: 'Enter', metaKey: true }],
    ['윈도우의 Ctrl+Enter', { key: 'Enter', ctrlKey: true }],
  ])('폼 어디서나 저장할 수 있도록 %s는 어느 칸에서든 저장 키다', (_label, fields) => {
    const event = buildKeyEvent({ ...fields, target: document.createElement('textarea') });
    expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(true);
  });

  test('한 줄 칸에서 바로 저장할 수 있도록 Enter만 눌러도 정한 칸이면 저장 키다', () => {
    const event = buildKeyEvent({ key: 'Enter', target: buildInput('title') });
    expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(true);
  });

  test('여러 줄 칸의 줄바꿈과 헷갈리지 않도록 Enter만 누른 곳이 정한 칸이 아니면 저장 키가 아니다', () => {
    const textarea = document.createElement('textarea');
    textarea.name = 'memo';
    const event = buildKeyEvent({ key: 'Enter', target: textarea });
    expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(false);
  });

  test.each([
    ['⌘↵', { key: 'Enter', metaKey: true }],
    ['제목 칸 Enter', { key: 'Enter' }],
  ])(
    '한글을 고르는 중 누른 Enter로 저장하지 않도록 조합 중 %s는 저장 키가 아니다',
    (_label, fields) => {
      const event = buildKeyEvent({ ...fields, isComposing: true, target: buildInput('title') });
      expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(false);
    },
  );

  test('누르고 있던 키로 저장되지 않도록 되풀이되는 Enter는 저장 키가 아니다', () => {
    const event = buildKeyEvent({ key: 'Enter', repeat: true, target: buildInput('title') });
    expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(false);
  });

  test('다른 단축키와 헷갈리지 않도록 Enter가 아니면 저장 키가 아니다', () => {
    const event = buildKeyEvent({ key: 's', metaKey: true, target: buildInput('title') });
    expect(isSaveKey({ event, enterFieldName: 'title' })).toBe(false);
  });
});

describe('누르고 있는 Enter 막기', () => {
  const HELD_ENTER = { key: 'Enter', repeat: true };

  afterEach(() => {
    fireEvent.keyUp(document.body, { key: 'Enter' });
  });

  test('뒤 화면의 버튼이 눌리지 않도록 Enter를 뗄 때까지만 되풀이되는 Enter를 막는다', () => {
    // When
    blockHeldEnter();
    const isHeldEnterAllowed = fireEvent.keyDown(document.body, HELD_ENTER);
    fireEvent.keyUp(document.body, { key: 'Enter' });
    const isNextHeldEnterAllowed = fireEvent.keyDown(document.body, HELD_ENTER);

    // Then
    expect(isHeldEnterAllowed).toBe(false);
    expect(isNextHeldEnterAllowed).toBe(true);
  });

  test('막힌 채 남지 않도록 키를 뗀 것을 듣지 못했어도 Enter를 새로 누르면 풀린다', () => {
    // Given: 누른 채 다른 앱으로 옮겨 keyup이 오지 않음
    blockHeldEnter();

    // When
    const isNewEnterAllowed = fireEvent.keyDown(document.body, { key: 'Enter' });
    const isHeldEnterAllowed = fireEvent.keyDown(document.body, HELD_ENTER);

    // Then
    expect(isNewEnterAllowed).toBe(true);
    expect(isHeldEnterAllowed).toBe(true);
  });
});
