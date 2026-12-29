// Kurulu Chrome'u başsız ve GPU'lu açar (playwright-core).
import { chromium } from 'playwright-core';
export async function launch(opts = {}) {
  return chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(opts.args || [])] });
}
// Sayfa açar, konsol hatalarını toplar: const {page, errors} = await open(browser, url)
export async function open(browser, url, { width = 1280, height = 720 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } }); const page = await ctx.newPage(); const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
  await page.goto(url); return { page, ctx, errors };
}
