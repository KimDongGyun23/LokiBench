import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

// 플러그인을 켜는 곳을 한 군데로 두려고 dayjs는 이 파일에서만 가져옴
// isoWeek: 월요일에 시작하는 주 (기본 주는 일요일 시작)
dayjs.extend(isoWeek);

export { dayjs };
export type { Dayjs } from 'dayjs';
