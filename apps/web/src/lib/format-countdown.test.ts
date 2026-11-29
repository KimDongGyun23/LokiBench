import { formatCountdown } from './format-countdown';

describe('남은 시간 표기', () => {
  test('5분 창의 처음을 꽉 찬 시간으로 보이도록 300000ms는 5:00으로 쓴다', () => {
    expect(formatCountdown(300000)).toBe('5:00');
  });

  test('1분 아래로 내려가도 분 자리를 지키도록 59000ms는 0:59로 쓴다', () => {
    expect(formatCountdown(59000)).toBe('0:59');
  });

  test('남은 시간이 0이 되기 전에 0:00으로 보이지 않도록 1초 안쪽은 올려서 0:01로 쓴다', () => {
    expect(formatCountdown(1)).toBe('0:01');
  });

  test('시계가 조금 늦게 닫혀도 음수로 보이지 않도록 지난 시간은 0:00으로 쓴다', () => {
    expect(formatCountdown(-500)).toBe('0:00');
  });
});
