import { expect, test, type Page } from '@playwright/test';
import { modules } from '../src/modules/registry';

const PARTS = ['question', 'model', 'ideas', 'notice', 'predict', 'math', 'misconception', 'exam', 'links'];

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test('home page lists every module and checklist', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Integration, parametric equations');
  for (const m of modules) {
    await expect(page.locator(`a[href="#${m.route}"]`).first()).toBeAttached();
  }
  await expect(page.getByRole('checkbox').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('settings switch the theme, keep it after a reload, and hide graph grid lines', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#i2-fundamental-theorem');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  const paperDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Light' }).check();
  await expect(root).toHaveAttribute('data-theme', 'light');
  const paperLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(paperLight).not.toBe(paperDark);
  // The graphs redraw in the new palette.
  await expect(page.locator('.MafsView').first()).toBeVisible();

  const lines = () => page.locator('.MafsView').first().locator('pattern, line').count();
  const before = await lines();
  await page.getByRole('radio', { name: 'Hide' }).check();
  await expect.poll(lines).toBeLessThan(before);

  await page.getByRole('radio', { name: 'Larger' }).check();
  await expect(root).toHaveCSS('font-size', '18.5px');

  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('font-size', '18.5px');

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Restore default settings' }).click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
});

for (const m of modules) {
  test(`${m.id} ${m.title} loads with every part and no errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/#${m.route}`);
    for (const part of PARTS) {
      await expect(page.locator(`[data-part="${part}"]`)).toHaveCount(1, { timeout: 15_000 });
    }
    const model = page.locator('[data-part="model"]');
    await expect(model.locator('.MafsView, canvas, .katex').first()).toBeVisible({ timeout: 15_000 });
    await expect(model).not.toContainText('NaN');
    await expect(model).not.toContainText('Infinity');
    expect(errors).toEqual([]);
  });

  test(`${m.id} predict-then-check runs`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/#${m.route}`);
    const predict = page.locator('[data-part="predict"]');
    await predict.getByRole('button', { name: 'Load this example' }).click();
    await predict.getByRole('radio').first().check();
    await predict.getByRole('button', { name: 'Check my prediction' }).click();
    await expect(predict.getByRole('status')).toBeVisible();
    await expect(page.locator('[data-part="model"]')).not.toContainText('NaN');
    expect(errors).toEqual([]);
  });
}
