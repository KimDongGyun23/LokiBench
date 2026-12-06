import { parseUrlId } from './parse-url-id';

describe('주소의 id 읽기', () => {
  test('주소에 쓰는 id 표기는 그 숫자로 읽는다', () => {
    // When
    const id = parseUrlId('42');

    // Then
    expect(id).toBe(42);
  });

  test.each(['07', '1.0', '1e0', '0', '-1', ' 7', 'abc', ''])(
    '같은 화면이 여러 주소로 열리지 않도록 양의 정수 표기가 아닌 %j는 id로 읽지 않는다',
    (text) => {
      // When
      const id = parseUrlId(text);

      // Then
      expect(id).toBeUndefined();
    },
  );

  test.each([null, undefined])('주소에 조각이 없으면(%j) id로 읽지 않는다', (text) => {
    // When
    const id = parseUrlId(text);

    // Then
    expect(id).toBeUndefined();
  });
});
