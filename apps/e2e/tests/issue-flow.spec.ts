import { expect, test } from '@playwright/test';

import { addProject } from './api';

test('한 일이 월간 회고까지 이어지도록 새로 만든 이슈를 보드에서 Done으로 끌면 월간의 닫은 이슈에 나온다', async ({
  page,
  request,
}) => {
  // Given: 프로젝트 보드에서 단축키로 이슈를 만듦
  const project = await addProject(request, '가계부');
  const title = `지출 목록 정렬 고치기 ${Date.now()}`;
  await page.goto(`/projects/${project.id}`);
  await expect(page.getByText('열린 마일스톤이 없습니다')).toBeVisible();
  await page.keyboard.press('c');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('제목').fill(title);
  await dialog.getByRole('button', { name: '만들기' }).click();

  const lane = page.getByRole('region', { name: '미지정' });
  const card = page.getByRole('button', { name: title });
  await expect(lane.getByRole('group', { name: 'To do' }).locator(card)).toBeVisible();

  // When: 진행 중을 거쳐 Done으로 끌고, 서버에 남았는지 보려고 새로고침함
  for (const status of ['In progress', 'Done']) {
    const column = lane.getByRole('group', { name: status });
    // 화면은 응답 전에 먼저 바뀌므로, 새로고침이 저장을 앞지르지 않게 응답까지 기다림
    const saved = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.ok(),
    );
    await card.dragTo(column, { steps: 10 });
    await expect(column.locator(card)).toBeVisible();
    await saved;
  }
  await page.reload();
  await expect(lane.getByRole('group', { name: 'Done' }).locator(card)).toBeVisible();

  // Then
  await page.getByRole('link', { name: '월간' }).click();
  const closedIssues = page.getByRole('region', { name: '닫은 이슈' });
  await expect(closedIssues.getByRole('button', { name: title })).toBeVisible();
});
