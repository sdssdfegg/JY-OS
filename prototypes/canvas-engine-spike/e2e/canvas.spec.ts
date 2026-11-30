import { expect, test } from '@playwright/test';
const engines = ['@xyflow/react', 'PixiJS', 'DOM + PixiJS'];
for (const engine of engines) {
  test(engine + ' renders a live interactive canvas for each required scale', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: engine }).click();
    for (const count of [100, 500, 1000]) {
      await page.getByRole('button', { name: String(count), exact: true }).click();
      await expect(page.locator('.canvas-counter')).toContainText(count + ' 节点');
      await expect(page.locator('.engine-surface')).toBeVisible();
      await expect(page.locator('.engine-surface canvas, .engine-surface .react-flow')).toHaveCount(1);
      const start = await page.evaluate(() => performance.now());
      await page.getByRole('button', { name: '重载数据' }).click();
      const duration = await page.evaluate((started) => performance.now() - started, start);
      expect(duration).toBeLessThan(15000);
    }
  });
}
test('shared controls support free nodes, undo, redo and JSON export', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '文本' }).click();
  await expect(page.locator('.canvas-counter')).toContainText('101 节点');
  await page.getByRole('button', { name: '撤销' }).click();
  await expect(page.locator('.canvas-counter')).toContainText('100 节点');
  await page.getByRole('button', { name: '重做' }).click();
  await expect(page.locator('.canvas-counter')).toContainText('101 节点');
  await page.getByRole('button', { name: '导出 JSON' }).click();
});
