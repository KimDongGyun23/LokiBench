import { expect, test } from '@playwright/test';

import { addIssue, addProject, changeIssue } from './api';

test('일일 보고에 그대로 붙여 넣도록 오늘 닫은 이슈, 진행한 이슈, 방금 쓴 메모를 클립보드에 복사한다', async ({
  page,
  request,
}) => {
  // Given: 오늘 이슈 하나를 닫고 하나를 진행함
  const project = await addProject(request, '블로그');
  const closed = await addIssue(request, { projectId: project.id, title: '글 목록 페이지 나누기' });
  const progressed = await addIssue(request, { projectId: project.id, title: '댓글 알림 메일' });
  await changeIssue(request, closed.id, { status: 'DONE' });
  await changeIssue(request, progressed.id, { status: 'IN_PROGRESS' });
  await page.goto('/today');
  await page.getByRole('textbox', { name: '메모' }).fill('배포는 내일');

  // When
  await page.getByRole('button', { name: '마크다운 복사' }).click();
  await expect(page.getByText('클립보드에 복사했습니다')).toBeVisible();

  // Then: 다른 테스트가 만든 이슈도 섞일 수 있어 이 테스트의 줄이 제자리에 있는지만 봄
  const report = await page.evaluate(() => navigator.clipboard.readText());
  const [done, rest] = report.split('### 진행\n');
  const [inProgress, memo] = rest.split('### 메모\n');
  expect(done).toMatch(/^## \d{1,2}\/\d{1,2} 일일 보고\n/);
  expect(done).toContain(`- [미지정] #${closed.number} 글 목록 페이지 나누기\n`);
  expect(inProgress).toContain(`- [미지정] #${progressed.number} 댓글 알림 메일\n`);
  expect(memo).toBe('배포는 내일\n');
});
