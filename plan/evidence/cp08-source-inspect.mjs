import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const out = 'C:/Users/Admin/AppData/Local/Temp/opencode/cp08-other';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
for (const slug of process.argv.slice(2).length ? process.argv.slice(2) : ['shell-bug', 'alien-bug-animated', 'spider-animated']) {
  await page.goto(slug.startsWith('https:') ? slug : `https://opengameart.org/content/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const text = await page.locator('body').innerText();
  const links = await page.locator('a').evaluateAll(as => as.map(a => ({ text: a.textContent.trim(), href: a.href })).filter(a => /\.(zip|blend|png|jpg)|sketchfab|creativecommons/.test(a.href)));
  await writeFile(`${out}/${slug.replaceAll(/[^a-zA-Z0-9-]/g, '_')}.json`, JSON.stringify({text, links}, null, 2));
  console.log(slug, JSON.stringify({text, links}));
}
await browser.close();
