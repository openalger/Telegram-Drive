import { expect, test } from '@playwright/test';
import { desktopFixture } from './desktop-fixture';

test('mobile upload starts at zero and completes without inventing intermediate progress', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await desktopFixture(page, { platform: 'android', holdAndroidUpload: true, pickedUploadPaths: ['/fixture/Zero progress.txt'], settings: { uploadProtectionPreference: 'standard' } });
  await page.goto('/');
  await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
  const navigation = page.getByRole('navigation', { name: 'Application navigation', exact: true });
  await navigation.getByRole('button', { name: 'Transfers', exact: true }).click();
  await expect(page.getByText('Zero progress.txt', { exact: true })).toBeVisible();
  const progress = page.getByRole('progressbar', { name: 'Zero progress.txt', exact: true });
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await page.evaluate(() => {
    // This reference is created by the controlled native fixture above.
    const testWindow = window as unknown as { __desktopTest: { releaseAndroidUpload: () => void } };
    testWindow.__desktopTest.releaseAndroidUpload();
  });
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await expect(progress).toHaveCount(0);
});
