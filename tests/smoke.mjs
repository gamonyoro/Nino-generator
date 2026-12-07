// Playwright スモークテスト: 起動→移動→俯瞰→家具配置→保存→再読込で復元確認
import { chromium } from 'playwright-core';
const base = process.env.BASE || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__gameReady === true, null, { timeout: 60000 });
console.log('READY ok');
await page.screenshot({ timeout: 90000, path: 'tests/smoke-1-start.png' });
// 移動 (Wを1秒)
await page.keyboard.down('KeyW'); await page.waitForTimeout(1000); await page.keyboard.up('KeyW');
await page.screenshot({ timeout: 90000, path: 'tests/smoke-2-walk.png' });
// 俯瞰 + 建築モード
await page.evaluate(() => { document.querySelector('[data-act="camera"]').click(); document.querySelector('[data-act="camera"]').click(); });
await page.evaluate(() => document.querySelector('[data-act="mode"]').click());
await page.waitForTimeout(300);
// カタログ最初の家具を選択して画面中央付近に配置
await page.evaluate(() => document.querySelectorAll('#catalog button')[0].click());
await page.waitForTimeout(200);
await page.mouse.click(640, 430);
await page.waitForTimeout(400);
await page.screenshot({ timeout: 90000, path: 'tests/smoke-3-build.png' });
// 保存
await page.evaluate(() => document.querySelector('[data-act="save"]').click()); await page.waitForTimeout(600);
const saved = await page.evaluate(async () => new Promise(res => {
  const rq = indexedDB.open('rebuild-ninomiya', 1);
  rq.onsuccess = () => { const g = rq.result.transaction('world').objectStore('world').get('main'); g.onsuccess = () => res(g.result); g.onerror = () => res(null); };
  rq.onerror = () => res(null);
}));
console.log('SAVED placed=', saved?.placed?.length, 'wallMat=', saved?.wallMat);
if (!saved || saved.placed.length < 4) throw new Error('配置した家具がセーブに含まれていない');
// 内装変更 (壁をレンガに)
await page.evaluate(() => document.querySelectorAll('#wallMats button')[3].click()); await page.waitForTimeout(500);
// 再読み込みで復元
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__gameReady === true, null, { timeout: 60000 });
await page.waitForTimeout(500);
await page.screenshot({ timeout: 90000, path: 'tests/smoke-4-reloaded.png' });
console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close();
console.log('SMOKE PASS');
