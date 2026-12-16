// Baseline regression only. No creature is selected, loaded or approved.
import { readFile } from 'node:fs/promises';
const playwright = new URL('../../node_modules/playwright/index.mjs', import.meta.url).href;
const source = (await readFile('src/app/browser-smoke.mjs', 'utf8'))
  .replace("from 'playwright'", `from '${playwright}'`)
  .replaceAll('cp07-', 'cp08-baseline-')
  .replaceAll('CP07 browser smoke PASS', 'CP08 BASELINE ONLY smoke PASS');
await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
