// 1초 (남은 시간을 초 단위로 보여 줌)
const SECOND_MS = 1000;

/**
 * 카운트다운에 보일 남은 시간을 `m:ss`로 쓴다.
 *
 * - 1초 안쪽이 남았을 때 0:00으로 보이지 않도록 초는 올려서 센다
 * - 지난 시간은 0:00으로 쓴다
 *
 * @param ms 남은 시간 (밀리초)
 * @returns 남은 시간 표기 (예: `4:59`)
 */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / SECOND_MS));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
