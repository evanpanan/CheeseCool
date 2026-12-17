import assert from 'node:assert/strict';
import type {Page} from 'puppeteer-core';

// Measure the visible face after its transition, not just the button's hit box.
export async function checkHeader(page: Page) {
  await page.waitForSelector('.appearance-switch', {visible: true});
  const offsets = await page.$eval('.appearance-switch', async button => {
    button.getBoundingClientRect();
    await Promise.all(button.getAnimations({subtree: true}).map(animation => animation.finished));
    const face = document.documentElement.dataset.theme === 'dark' ? '.appearance-light-action' : '.appearance-night-action';
    const header = button.closest('header')!;
    const failures: string[] = [];
    if (getComputedStyle(button.querySelector(face)!).opacity !== '1') failures.push(face);
    for (const control of header.querySelectorAll('.workspace-create,.collection-share-trigger,.appearance-switch,.account-trigger')) {
      const r = control.getBoundingClientRect();
      const icon = control.querySelector(control === button ? face + ' svg' : 'svg,.account-avatar')?.getBoundingClientRect();
      if (r.left < 0 || r.right > innerWidth || r.width < 44 || r.height < 44 ||
          !icon || Math.abs(icon.left + icon.right - r.left - r.right) > 1 ||
          Math.abs(icon.top + icon.bottom - r.top - r.bottom) > 1) failures.push(control.className);
    }
    return failures;
  });
  assert.deepEqual(offsets, [], 'Header icons should be centered inside visible touch targets');
}
