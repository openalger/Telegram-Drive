import { expect, test } from '@playwright/test';
import { desktopFixture, openSettings, openTransfers } from './desktop-fixture';

// Shipped application/providers; only native commands and Telegram are controlled.
test('navigation keeps file selection and live transfers separate from utility pages', async ({ page }) => {
  await desktopFixture(page, { populatedTransfers: true });
  await page.goto('/');
  const file = page.getByText('Holiday folder photo.jpg', { exact: true });
  await expect(file).toBeVisible();
  await expect(page.getByTestId('transfer-center')).toHaveCount(0);
  const position = (await file.boundingBox())!.y;
  await page.getByRole('checkbox', { name: 'Select results', exact: true }).check();
  await expect(page.getByRole('toolbar')).toContainText('1 file selected');
  await expect(page.getByRole('checkbox', { name: 'Deselect Holiday folder photo.jpg', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await file.click();
  await expect(page.getByRole('toolbar')).toContainText('1 file selected');
  await expect(page.getByRole('toolbar').getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  expect((await file.boundingBox())!.y).toBeCloseTo(position, 0);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: /^Search files/ })).toBeVisible();
  await openTransfers(page, 'upload');
  const transfers = page.getByTestId('transfer-center');
  await expect(transfers).toContainText('Fixture retry.bin');
  await transfers.getByRole('combobox', { name: 'Sort transfers' }).selectOption('newest');
  await page.locator('[data-app-page="files"]').click();
  await expect(transfers).toBeHidden();
  await expect(file).toBeVisible();
  await openTransfers(page, 'upload');
  await expect(transfers.getByRole('combobox', { name: 'Sort transfers' })).toHaveValue('newest');
  await expect(transfers).toContainText('Fixture retry.bin');
  await openSettings(page);
  const settings = page.getByTestId('settings-page');
  await settings.getByRole('button', { name: 'Themes', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('button', { name: 'Themes', exact: true })).toHaveAttribute('aria-current', 'page');
  await settings.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(file).toBeVisible();
});

for (const os of ['windows', 'macos', 'linux'] as const) {
  test(`frameless OS-adaptive titlebar renders ${os} chrome without colliding with dialog Close`, async ({ page }) => {
    await desktopFixture(page, { platform: os, populatedTransfers: true });
    await page.goto('/');
    const titlebar = page.getByTestId('window-titlebar');
    await expect(titlebar).toBeVisible();
    await expect(titlebar).toHaveAttribute('data-os-chrome', os);
    await expect(titlebar.getByRole('navigation', { name: 'Application navigation', exact: true })).toBeVisible();
    await expect(titlebar.getByRole('button', { name: 'Command palette', exact: true })).toBeVisible();
    if (os === 'macos') {
      await expect(titlebar.getByRole('button', { name: 'Close window', exact: true })).toHaveCount(0);
    } else {
      await expect(titlebar.getByRole('button', { name: 'Minimize window', exact: true })).toBeVisible();
      await expect(titlebar.getByRole('button', { name: 'Close window', exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Search filters', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Close', exact: true })).toHaveCount(1);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
  });
}

test('command palette performs navigation and folder opening with keyboard selection', async ({ page }) => {
  await desktopFixture(page);
  await page.goto('/');
  await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Command palette', exact: true });
  await expect(palette).toBeVisible();
  await palette.getByRole('combobox').fill('Transfers');
  await expect(palette.getByRole('option', { name: 'Transfers', exact: true })).toHaveAttribute('data-selected', 'true');
  await palette.getByRole('combobox').press('Enter');
  await expect(palette).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Transfers', exact: true })).toBeVisible();
  await page.keyboard.press('Control+k');
  await palette.getByRole('combobox').fill('Photos');
  await expect(palette.getByRole('option', { name: 'Photos', exact: true })).toHaveAttribute('data-selected', 'true');
  await palette.getByRole('combobox').press('Enter');
  await expect(palette).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Photos', exact: true })).toBeVisible();
  await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
});

for (const width of [320, 375, 414, 768]) {
  test(`mobile files, folder chooser and settings are operable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 850 });
    await desktopFixture(page, { platform: 'android' });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Application navigation', exact: true });
    await expect(navigation).toBeVisible();
    await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
    await navigation.getByRole('button', { name: /Settings/ }).click();
    await expect(page.getByRole('button', { name: 'General', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    const settings = page.getByTestId('settings-page');
    await expect(settings).toBeVisible();
    await expect(settings.getByRole('switch', { name: 'Performance Mode', exact: true })).toBeVisible();
    await settings.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(settings).toHaveCount(0);
    await page.getByRole('button', { name: 'Themes', exact: true }).click();
    await expect(settings.getByRole('button', { name: 'Create New Theme', exact: true })).toBeVisible();
    expect(await page.locator('body').evaluate(element => element.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`mobile-settings-${width}.png`) });
    await settings.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(settings).toHaveCount(0);
    await navigation.getByRole('button', { name: /Files/ }).click();
    await expect(page.getByText('Holiday folder photo.jpg', { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`mobile-files-${width}.png`) });
  });
}
