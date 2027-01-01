import { readLastCreatedProjectId, writeLastCreatedProjectId } from './last-created-project';

describe('마지막으로 이슈를 만든 프로젝트', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('다음 새 이슈가 같은 프로젝트로 열리도록 적어 둔 프로젝트를 다시 읽는다', () => {
    // When
    writeLastCreatedProjectId(3);

    // Then
    expect(readLastCreatedProjectId()).toBe(3);
  });

  test('처음 쓰는 브라우저에서도 열리도록 적어 둔 것이 없으면 null을 준다', () => {
    // When, Then
    expect(readLastCreatedProjectId()).toBeNull();
  });

  test('남이 고친 값으로 깨지지 않도록 프로젝트 id로 읽을 수 없는 값은 null로 본다', () => {
    // Given
    writeLastCreatedProjectId(3);
    const [storageKey] = Object.keys(localStorage);
    localStorage.setItem(storageKey, '가계부');

    // When, Then
    expect(readLastCreatedProjectId()).toBeNull();
  });
});
