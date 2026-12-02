/* eslint-disable no-await-in-loop -- Each route must be visited sequentially in the same browser page. */
import { expect, test } from '@playwright/test';

test('opens a component from the index and preserves its direct link on refresh', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Dialog', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dialog', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dialog', exact: true })).toBeVisible();
});

test('every public component and utility example renders without browser errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const families = [
    'accordion',
    'alert-dialog',
    'autocomplete',
    'avatar',
    'button',
    'checkbox',
    'checkbox-group',
    'collapsible',
    'combobox',
    'context-menu',
    'dialog',
    'drawer',
    'field',
    'fieldset',
    'form',
    'input',
    'menu',
    'menubar',
    'meter',
    'navigation-menu',
    'number-field',
    'otp-field',
    'popover',
    'preview-card',
    'progress',
    'radio',
    'radio-group',
    'scroll-area',
    'select',
    'separator',
    'slider',
    'switch',
    'tabs',
    'toast',
    'toggle',
    'toggle-group',
    'toolbar',
    'tooltip',
  ];
  for (const family of families) {
    const label =
      family === 'otp-field'
        ? 'OTP field'
        : family[0].toUpperCase() + family.slice(1).replaceAll('-', ' ');
    await page.goto('./');
    await page.getByRole('link', { name: label, exact: true }).click();
    await expect(page.locator('main h1')).toHaveText(label);
    await expect(page.locator('.demo').locator(':scope > *').first()).toBeAttached();
  }
  for (const utility of ['direction-provider', 'csp-provider', 'merge-props', 'use-render']) {
    await page.goto(`./#/utils/${utility}`);
    await expect(page.getByRole('button', { name: 'Two handlers: 0' })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('controlled state responds to pointer and keyboard and preserves disabled semantics', async ({
  page,
}) => {
  await page.goto('./#/interactions');
  const control = page.getByRole('switch', { name: 'Controlled notifications' });
  await expect(control).not.toBeChecked();
  await page.getByRole('button', { name: 'Toggle externally' }).click();
  await expect(control).toBeChecked();
  await control.focus();
  await page.keyboard.press('Space');
  await expect(control).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Disabled action' })).toBeDisabled();
});

test('nested popup selection and dialog dismissal restore focus', async ({ page }) => {
  await page.goto('./#/interactions');
  const trigger = page.getByRole('button', { name: 'Open nested example', includeHidden: true });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.getByRole('menuitem', { name: 'Save', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('Action: Saved');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(trigger).not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('select supports keyboard selection', async ({ page }) => {
  await page.goto('./#/components/select');
  const select = page.getByRole('combobox');
  await expect(select).toContainText('Select apple');
  await select.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.getByRole('option', { name: 'Gala', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(select).toContainText('Gala');
});

test('form submission displays validation and allows correcting the input', async ({ page }) => {
  await page.goto('./#/components/form');
  const input = page.getByRole('textbox', { name: 'Homepage' });
  await expect(input).toHaveValue('https://example.com');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('The example domain is not allowed')).toBeVisible();
  await input.fill('https://base-ui.com');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('status')).toHaveText('Submitted https://base-ui.com');
});

test('toast creation and dismissal update the list', async ({ page }) => {
  await page.goto('./#/components/toast');
  await page.getByRole('button', { name: 'Create toast' }).click();
  await expect(page.getByText('Toast 1 created')).toBeVisible();
  await page.getByText('Toast 1 created').hover();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Toast 1 created')).toBeHidden();
});

test('detached trigger payload follows the active row', async ({ page }) => {
  await page.goto('./#/perf/detached-triggers');
  await page.getByRole('button', { name: 'Toggle', exact: true }).click();
  await page.getByRole('button', { name: 'Dialog', exact: true }).nth(1).click();
  await expect(page.getByRole('dialog')).toContainText('Dialog content for Row 2');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Dialog', exact: true }).nth(0).click();
  await expect(page.getByRole('dialog')).toContainText('Dialog content for Row 1');
});

test('contained benchmark honors persisted settings and completes a measured run', async ({
  page,
}) => {
  await page.goto('./#/perf/contained-triggers');
  await page.getByRole('checkbox', { name: 'Menu', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Popover', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Preview Card', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Tooltip', exact: true }).uncheck();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Menu', exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Toggle', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dialog', exact: true })).toHaveCount(500);
  await page.getByRole('button', { name: 'Dialog', exact: true }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Dialog content for Row 1');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  const result = page.waitForEvent('console', {
    predicate: (message) => message.text().startsWith('Average:'),
  });
  await page.getByRole('button', { name: 'Run 10', exact: true }).click();
  await result;
  await expect(page.getByRole('status')).toContainText('Ready');
  await expect(page.getByRole('button', { name: 'Dialog', exact: true })).toHaveCount(500);
});

test('toolbar placeholder link keeps the example mounted on pointer and keyboard activation', async ({
  page,
}) => {
  await page.goto('./#/components/toolbar');
  const link = page.getByRole('link', { name: 'Edited 51m ago' });
  await link.click();
  await expect(page).toHaveURL(/#\/components\/toolbar$/);
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/components\/toolbar$/);
  await expect(page.getByRole('toolbar')).toBeVisible();
});

test('performance shortcut redirects to the default experiment', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Performance benchmarks', { exact: true })).toBeVisible();
  await page.goto('./#/perf');
  await expect(page).toHaveURL(/#\/perf\/contained-triggers$/);
  await expect(page.getByRole('button', { name: 'Run 10', exact: true })).toBeVisible();
});
