import { expect, test } from '@playwright/test';

const profiling = ['1', 'true'].includes(process.env.SOLID_PROFILING ?? '');

for (const experiment of ['contained', 'detached']) {
  test(`${experiment} exposes Solid tracks only in the profiling build`, async ({ page }) => {
    await page.addInitScript(() => {
      const tracks: string[] = [];
      Object.assign(globalThis, { profileTracks: tracks });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (
            entry instanceof PerformanceMeasure &&
            entry.detail?.devtools?.trackGroup === 'Solid'
          ) {
            tracks.push(entry.detail.devtools.track);
          }
        }
      }).observe({ type: 'measure' });
      localStorage.setItem(
        'base-ui:perf-settings',
        JSON.stringify({
          renderDialog: true,
          renderMenu: false,
          renderPopover: false,
          renderPreviewCard: false,
          renderTooltip: false,
        }),
      );
    });
    await page.goto(`./#/perf/${experiment}-triggers`);
    await page.getByRole('button', { name: 'Toggle', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Dialog', exact: true })).toHaveCount(500);
    const expectedTracks = profiling ? expect.arrayContaining(['Propagation', 'Effects']) : [];
    const mountTracks = await page.evaluate(
      () => Reflect.get(globalThis, 'profileTracks') as string[],
    );
    expect(mountTracks).toEqual(expectedTracks);
    await page.evaluate(() => {
      Reflect.get(globalThis, 'profileTracks').length = 0;
    });
    await page.getByRole('button', { name: 'Dialog', exact: true }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const updateTracks = await page.evaluate(
      () => Reflect.get(globalThis, 'profileTracks') as string[],
    );
    expect(updateTracks).toEqual(expectedTracks);
  });
}
