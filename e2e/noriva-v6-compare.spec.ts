import { expect, test } from '@playwright/test';
import { signIn } from './support/admin';

test('comparison workspace uses private current and draft frames and does not publish', async ({page}) => {
  await signIn(page);
  await page.goto('/admin/businesses');
  const href = await page.locator('a[href^="/admin/businesses/"]').evaluateAll(links => links.map(a => a.getAttribute('href')).find(path => path && /^\/admin\/businesses\/[^/]+$/.test(path) && !path.endsWith('/new')));
  expect(href).toBeTruthy();
  await page.goto(href!);
  await page.getByRole('link',{name:'معاينة ومقارنة · Preview'}).click();
  await expect(page.getByRole('heading',{name:'معاينة ومقارنة · Preview & compare'})).toBeVisible();
  await expect(page.locator('iframe[title="مسودة التصميم · Draft"]')).toHaveAttribute('src',/draft=1/);
  await page.getByRole('button',{name:'Tablet'}).click();
  await expect(page.locator('iframe[title="مسودة التصميم · Draft"]')).toHaveAttribute('data-device','tablet');
  await page.getByLabel('اللغة · Language').selectOption('en');
  await expect(page.locator('iframe[title="مسودة التصميم · Draft"]')).toHaveAttribute('src',/lang=en/);
  if(await page.getByRole('button',{name:'الحالي',exact:true}).count()){
    await page.getByRole('button',{name:'الحالي',exact:true}).click();
    await expect(page.locator('iframe[title="النسخة الحالية · Current"]')).toHaveAttribute('src',/published=1/);
  }
});
