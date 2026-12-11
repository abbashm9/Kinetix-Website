// Renders brand_assets/og-cover.png and og-cover-ar.png (1200x630, 1x) from og-cover-src.html.
// Uses playwright-core (not a repo dependency): set PLAYWRIGHT_CORE to its path if it is not in ~/node_modules.
import { createRequire } from 'module';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || path.join(os.homedir(), 'node_modules/playwright-core'));
const here = path.dirname(fileURLToPath(import.meta.url));
const exec = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: fs.existsSync(exec) ? exec : undefined, args: ['--mute-audio', '--allow-file-access-from-files'] });
try {
  for (const [q, out] of [['', 'og-cover.png'], ['?lang=ar', 'og-cover-ar.png']]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto('file://' + path.join(here, 'og-cover-src.html') + q, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(here, 'brand_assets', out), clip: { x: 0, y: 0, width: 1200, height: 630 } });
    await page.close();
    console.log('saved', out);
  }
} finally { await browser.close(); }
