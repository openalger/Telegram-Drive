import { expect, test } from '@playwright/test';
import { desktopFixture, nativeCalls } from './desktop-fixture';

// Real mobile entry point, account-owned controllers and dialogs. Native I/O is controlled.
test('cancelling shared-file upload preserves the cached original and creates no transfer', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await desktopFixture(page, { platform: 'android', androidNetworkAvailable: false, cachedFiles: [{ uri: 'content://fixture/shared-note', cached_path: '/fixture/Shared note.txt', file_name: 'Shared note.txt', file_size: 1024 }] });
  await page.goto('/');
  await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Application navigation', exact: true });
  await navigation.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /^Shared Files/ }).click();
  const shared = page.getByRole('dialog', { name: /^Shared Files/ });
  await expect(shared.getByText('Shared note.txt', { exact: true })).toBeVisible();
  await shared.getByRole('button', { name: /^Upload/ }).click();
  const choice = page.getByRole('dialog', { name: /How should we store/ });
  await expect(choice).toBeVisible();
  await choice.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(choice).toHaveCount(0);
  await page.getByRole('button', { name: /^Shared Files/ }).click();
  await expect(shared.getByText('Shared note.txt', { exact: true })).toBeVisible();
  expect(await nativeCalls(page, 'cmd_remove_cached_path')).toHaveLength(0);
  expect(await nativeCalls(page, 'cmd_stage_android_upload')).toHaveLength(0);
  expect(await nativeCalls(page, 'cmd_upload_file')).toHaveLength(0);
});

test('mobile rename uses the account-owned file operation instead of a transient local label', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await desktopFixture(page, { platform: 'android' });
  await page.goto('/');
  await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /File actions Holiday folder photo\.jpg/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Rename', exact: true }).click();
  const rename = page.getByRole('dialog', { name: 'Rename File', exact: true });
  await rename.getByRole('textbox', { name: 'File name', exact: true }).fill('Trip photo.jpg');
  await rename.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(rename).toHaveCount(0);
  await expect(page.getByText('Renamed to "Trip photo.jpg"', { exact: true })).toBeVisible();
  expect((await nativeCalls(page, 'cmd_rename_file')).at(-1)?.args).toMatchObject({ ownerId: '101', folderId: 9, messageId: 42, newName: 'Trip photo.jpg', localOnly: false });
});
