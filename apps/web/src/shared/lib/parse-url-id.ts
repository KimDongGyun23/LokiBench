// 주소의 id로 받아들이는 표기 (앞자리가 0이 아닌 양의 정수)
const ID_PATTERN = /^[1-9]\d*$/;

/**
 * 주소 조각을 id 숫자로 읽는다.
 *
 * - 01, 1.0, 1e0처럼 같은 숫자로 읽히는 다른 표기는 받지 않는다 (한 화면이 여러 주소로 열리지 않게)
 *
 * @param text 주소의 경로 조각이나 쿼리 값 (없으면 null 또는 undefined)
 * @returns id 숫자, 양의 정수 표기가 아니면 undefined
 */
export function parseUrlId(text: string | null | undefined): number | undefined {
  const isIdText = typeof text === 'string' && ID_PATTERN.test(text);

  // 양의 정수 표기가 아니면 id로 보지 않음
  if (!isIdText) return undefined;
  return Number(text);
}
