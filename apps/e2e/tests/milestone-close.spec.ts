import { expect, test } from '@playwright/test';

import { addIssue, addMilestone, addProject, changeIssue } from './api';

test('남은 일을 두고 닫지 않도록 화면을 연 뒤 생긴 열린 이슈도 서버가 막고, 그 이슈를 끝내면 닫힌다', async ({
  page,
  request,
}) => {
  // Given: 이슈가 없는 마일스톤 화면을 연 뒤, 다른 곳에서 이슈가 추가됨
  const project = await addProject(request, '독서 기록');
  const milestone = await addMilestone(request, {
    projectId: project.id,
    title: '책 상세 개편',
  });
  await page.goto(`/milestones/${milestone.id}`);
  const closeButton = page.getByRole('button', { name: '닫기', exact: true });
  await expect(closeButton).toBeVisible();
  const issue = await addIssue(request, {
    projectId: project.id,
    milestoneId: milestone.id,
    title: '서평 본문 꾸미기',
  });

  // When
  const rejection = page.waitForResponse(
    (response) => response.request().method() !== 'GET' && response.status() === 409,
  );
  await closeButton.click();
  await rejection;

  // Then: 남은 이슈 번호를 알리고 마일스톤은 열려 있음
  await expect(
    page.getByText(`열린 이슈 1개가 남아 있어 닫을 수 없습니다: #${issue.number}`),
  ).toBeVisible();
  await expect(page.getByText('닫힌 마일스톤입니다')).toBeHidden();

  // When: 남은 이슈를 끝내고 다시 닫음
  await changeIssue(request, issue.id, { status: 'DONE' });
  await page.reload();
  await closeButton.click();

  // Then
  await expect(page.getByText('닫힌 마일스톤입니다')).toBeVisible();
});
