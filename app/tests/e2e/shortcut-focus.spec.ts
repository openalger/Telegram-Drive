import { expect, test } from '@playwright/test';
import { desktopFixture } from './desktop-fixture';

test('focused toolbar controls keep selection and activate their own action rather than the selected file', async ({ page }) => {
  await desktopFixture(page);
  await page.goto('/');
  await page.getByText('Holiday folder photo.jpg', { exact: true }).click();
  const selection = page.getByText('1 file selected', { exact: true });
  await expect(selection).toBeVisible();
  const details = page.getByRole('button', { name: 'Details', exact: true });
  await details.focus();
  for (const key of ['Delete', 'Backspace', 'Control+f']) {
    await details.press(key);
    await expect(details).toBeFocused();
    await expect(selection).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await details.press('Enter');
  await expect(details).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  const sort = page.getByRole('button', { name: 'Sort files', exact: true });
  await sort.press('Enter');
  await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Name', exact: true })).toBeVisible();
});
