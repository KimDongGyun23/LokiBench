import { notify } from '@/shared/ui/toast/notify';

/**
 * 글을 클립보드에 넣고 결과를 토스트로 알린다.
 *
 * - 브라우저가 클립보드 쓰기를 막으면 던지지 않고 실패 토스트를 띄운다
 *
 * @param text 클립보드에 넣을 글
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    notify.success('클립보드에 복사했습니다');
  } catch {
    notify.error('복사하지 못했습니다');
  }
}
