import { useEffect, useEffectEvent, useRef } from 'react';

// 글자를 받는 곳 (입력칸, 그리고 글자로 항목을 고르는 드롭다운과 날짜 버튼)
const TYPING_TARGET_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [role="combobox"], [aria-haspopup]';

// 화면 위에 떠 있는 창 (이슈 창, 팔레트, 확인 창, 펼친 드롭다운과 달력)
const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [role="listbox"]';

// 팔레트를 열지 않을 때 (답을 기다리는 확인 창, 펼친 드롭다운과 달력)
// 팔레트 검색칸도 늘 펼쳐진 combobox라서 드롭다운은 버튼인 것만 봄
const PALETTE_BLOCKER_SELECTOR =
  '[role="alertdialog"], button[role="combobox"][aria-expanded="true"], button[aria-haspopup][aria-expanded="true"]';

interface UseGlobalShortcutsParams {
  onCreateIssue: () => void;
  onTogglePalette: () => void;
}

/**
 * 어느 화면에서나 듣는 단축키를 건다.
 *
 * - C: 새 이슈 창. 글자를 받는 곳에 포커스가 있거나 떠 있는 창이 있으면 무시한다
 *   - 자판 위치로 판단해서 한글 입력 상태에서도 듣는다
 *   - 누른 글자가 새 이슈 창의 제목에 들어가지 않게 막는다 (길게 눌러 되풀이되는 입력도 키를 뗄 때까지 막음)
 * - ⌘K (윈도우는 Ctrl+K): 팔레트 여닫기. 입력 중에도 듣고, 답을 기다리는 확인 창이나 펼친 드롭다운, 달력이 있을 때만 무시한다
 *   - 누르고 있어 되풀이되는 입력은 막기만 한다 (여닫기를 되풀이하지 않음)
 * - ESC는 떠 있는 창이 저마다 닫아서 여기서 다루지 않는다
 *
 * @param params.onCreateIssue C를 눌렀을 때 부를 함수
 * @param params.onTogglePalette ⌘K를 눌렀을 때 부를 함수
 */
export function useGlobalShortcuts({ onCreateIssue, onTogglePalette }: UseGlobalShortcutsParams) {
  // 새 이슈 창을 연 C를 아직 누르고 있는지
  const isCreateKeyHeldRef = useRef(false);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const { code, metaKey, ctrlKey, altKey, target } = event;

    // 창이 뜨면 포커스가 제목 칸으로 가서, 누르고 있는 동안 되풀이되는 입력이 제목에 쌓이지 않게 함
    if (code === 'KeyC' && event.repeat && isCreateKeyHeldRef.current) {
      event.preventDefault();
      return;
    }

    if (code === 'KeyK' && (metaKey || ctrlKey) && !altKey) {
      event.preventDefault();
      if (event.repeat) return;
      if (document.querySelector(PALETTE_BLOCKER_SELECTOR) === null) onTogglePalette();
      return;
    }

    if (code !== 'KeyC' || metaKey || ctrlKey || altKey) return;
    const isTyping = target instanceof Element && target.closest(TYPING_TARGET_SELECTOR) !== null;
    if (isTyping || document.querySelector(OVERLAY_SELECTOR) !== null) return;

    event.preventDefault();
    isCreateKeyHeldRef.current = true;
    onCreateIssue();
  });

  const handleKeyUp = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === 'KeyC') isCreateKeyHeldRef.current = false;
  });

  useEffect(() => {
    // 이슈 창은 안에서 눌린 키를 밖으로 올려보내지 않아서, 내려가는 길(capture)에서 먼저 들음
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
    };
  }, []);
}
