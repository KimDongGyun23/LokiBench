import type { KeyboardEvent } from 'react';

// 저장 키 판단에 쓰는 키 입력 값
type SaveKeyEvent = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'repeat' | 'target'> & {
  nativeEvent: Pick<KeyboardEvent['nativeEvent'], 'isComposing'>;
};

// 저장 키를 판단할 때 넘기는 값
interface IsSaveKeyParams {
  event: SaveKeyEvent;
  enterFieldName: string;
}

/**
 * 폼에서 눌린 키가 저장 키인지 판단한다.
 *
 * - ⌘↵(윈도우는 Ctrl+Enter)는 폼 어디서나, Enter만은 정한 한 줄 칸에서 저장한다
 * - 한글을 고르는 중 누른 Enter는 저장하지 않는다
 * - 누르고 있어 되풀이되는 Enter는 저장하지 않는다 (팔레트에서 창을 연 Enter가 제목 칸으로 이어지기도 함)
 *
 * @param params.event 폼에서 눌린 키
 * @param params.enterFieldName Enter만 눌러도 저장하는 입력칸의 name
 * @returns 저장할지
 */
export function isSaveKey({ event, enterFieldName }: IsSaveKeyParams): boolean {
  const { key, metaKey, ctrlKey, repeat, target, nativeEvent } = event;
  if (key !== 'Enter' || repeat || nativeEvent.isComposing) return false;
  if (metaKey || ctrlKey) return true;

  return target instanceof HTMLInputElement && target.name === enterFieldName;
}
