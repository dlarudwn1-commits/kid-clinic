// 시험용 앱(npm run build:fixture)을 폭 390과 1280의 브라우저에서 끝까지 눌러 본다. Playwright가 필요하다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2];
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try { const b = await readFile(`dist-fixture${p}`); res.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }).end(b); } catch { res.writeHead(404).end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const audit = () => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push(`가로 넘침 ${document.documentElement.scrollWidth}`);
  const lum = (c) => c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  for (const el of document.querySelectorAll('body *')) {
    if (!el.checkVisibility() || el.closest('.skip,svg')) continue;
    const label = `${el.tagName}.${el.className} ${el.textContent.trim().slice(0, 20)}`;
    const cs = getComputedStyle(el);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) {
      if (parseFloat(cs.fontSize) < 15) bad.push(`작은 글자 ${cs.fontSize} ${label}`);
      let p = el; while (p && (rgb(getComputedStyle(p).backgroundColor)[3] ?? 1) === 0) p = p.parentElement;
      const [a, b] = [lum(rgb(cs.color).slice(0, 3)), lum(p ? rgb(getComputedStyle(p).backgroundColor).slice(0, 3) : [255, 255, 255])];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) bad.push(`대비 ${ratio.toFixed(2)} ${label}`);
    }
    if (el.matches('a,button,input,select') && (el.offsetHeight < 32 || el.offsetWidth < 32)) bad.push(`작은 단추 ${el.offsetWidth}x${el.offsetHeight} ${label}`);
  }
  return bad;
};
const browser = await chromium.launch();
const problems = [];
await Promise.all([360, 390, 1280].map(async (width) => {
  const me = { latitude: 37.5663, longitude: 126.9779 };
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width, height: 844 }, geolocation: me, permissions: ['geolocation'], timezoneId: 'America/New_York', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-27T14:00:00+09:00')); // 일요일 오후. 기기 시간대가 달라도 한국 시각으로 셈하는지 함께 본다
  page.on('pageerror', (e) => problems.push(`${width} 오류 ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith(base)) problems.push(`${width} 바깥 요청 ${r.url()}`); });
  const look = async (name) => { await page.waitForTimeout(600); problems.push(...(await page.evaluate(audit)).map((b) => `${width} ${name}: ${b}`)); if (shots) await page.screenshot({ path: `${shots}/${width}-${name}.png`, fullPage: true }); };
  const expect = (ok, what) => { if (!ok) problems.push(`${width} 실패: ${what}`); };
  const until = (sel, want) => page.waitForFunction(([q, w]) => [...document.querySelectorAll(`${q} h3`)].map((e) => e.innerText).join().startsWith(w), [sel, want], { timeout: 5000 }).catch(() => {});
  const names = (sel) => page.locator(`${sel} h3`).allInnerTexts();
  const daytime = await (await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' })).newPage(); await daytime.clock.setFixedTime(new Date('2026-12-28T11:00:00+09:00')); await daytime.goto(base); problems.push(...(await daytime.evaluate(audit)).map((b) => `${width} day: ${b}`)); if (shots) await daytime.screenshot({ path: `${shots}/${width}-day.png`, fullPage: true });
  await page.clock.setFixedTime(new Date('2026-12-27T14:00:00+09:00')); await page.goto(base); await page.evaluate(() => { document.documentElement.dataset.sky = 'night'; }); await page.waitForFunction(() => /지금 여는 곳/.test(document.querySelector('.pick.kid span').textContent) && /24시/.test(document.querySelector('.pick.pet span').textContent), null, { timeout: 5000 }).catch(() => problems.push(`${width} 실패: 열자마자 내 주변 결과`)); expect(/문 연 곳이 .*m 앞이다/.test(await page.innerText('h1')), '제목에 실제 거리'); await look('home');
  const slots = async () => (await page.locator('#card-rows .go').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join('/');
  expect(/견본달빛아동병원 23:00까지/.test(await slots()) && /견본바다동물의료센터/.test(await slots()), `응급표: ${await slots()}`); expect(await page.locator('#card-rows .from a[href*="/ko-kr/e/"]').count() > 2, '응급표의 병원 출처');
  await page.click('#card-here'); await page.waitForFunction(() => /만들었습니다/.test(document.querySelector('#card-said').textContent)); expect((await page.innerText('#card-place')) === '우리 집 근처', '내 위치로 만들기'); await page.selectOption('#card-pick', '견본'); await page.waitForFunction(() => document.querySelector('#card-place').textContent === '견본');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#card-send')]); if (shots) await file.saveAs(`${shots}/${width}-card.png`); expect(/\.png$/.test(file.suggestedFilename()), `그림 저장: ${file.suggestedFilename()}`);
  await page.evaluate(() => { window.print = () => {}; }); await page.click('#card-print'); await page.emulateMedia({ media: 'print' }); expect(!(await page.locator('.pick.kid').isVisible()) && await page.locator('.paper').isVisible(), '응급표만 인쇄'); if (shots) await page.screenshot({ path: `${shots}/${width}-print.png` }); await page.emulateMedia({ media: null }); await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await page.click('[data-kind=kid]'); await page.waitForSelector('#list .place');
  expect((await names('#list')).join() === '견본둘소아과의원,견본달빛아동병원,견본밤샘아동병원', `일요일 오후 목록: ${await names('#list')}`);
  expect((await names('#closed-list')).join() === '견본하나소아청소년과의원', `닫힌 곳: ${await names('#closed-list')}`);
  expect((await names('#near-list')).join() === '견본가정의학과의원', `함께 보는 곳: ${await names('#near-list')}`);
  expect(await page.locator('#list .call').first().getAttribute('href') === 'tel:02-000-0002', '전화 연결'); expect(/맞춰 본 3곳 가운데 AI가 말한 곳은 \d곳/.test(await page.innerText('#said')), `맞춰 본 수: ${await page.innerText('#said')}`); await look('kid');
  await page.fill('#time', '2026-12-28T10:00'); await until('#list', '견본하나'); expect((await names('#list'))[0] === '견본하나소아청소년과의원', `월요일 오전 첫 곳: ${await names('#list')}`);
  await page.fill('#time', '2027-01-01T16:00'); await until('#list', '견본달빛'); expect((await names('#list')).join() === '견본달빛아동병원,견본밤샘아동병원', `공휴일 오후: ${await names('#list')}`);
  await page.click('#now'); await until('#list', '견본둘'); expect((await names('#list'))[0] === '견본둘소아과의원', '지금으로 돌아가기');
  await page.locator('#list .save').first().click(); await page.goBack(); expect(await page.locator('#start').isVisible(), '뒤로 가기로 첫 화면'); await page.click('[data-tab=mine]'); expect((await names('#mine-list')).join() === '견본둘소아과의원', '단골 병원 저장'); await look('mine'); await page.click('[data-tab=towns]'); await look('towns');
  await page.evaluate(() => { const m = JSON.parse(localStorage.mine); m[0].hours = Array(8).fill(null); localStorage.mine = JSON.stringify(m); }); await page.reload(); await page.waitForFunction(() => /까지 진료/.test(document.querySelector('#mine-list').textContent), null, { timeout: 4000 }).catch(() => problems.push(`${width} 실패: 단골 병원 자료 갱신`)); await page.evaluate(() => { document.documentElement.dataset.sky = 'night'; });
  await page.click('.naming summary'); await page.fill('[name=kid]', '민준'); await page.fill('[name=pet]', '콩이'); await look('naming'); await page.click('#naming button'); expect((await page.innerText('#card-title')) === '민준·콩이 응급표', '응급표 이름'); expect((await page.locator('.pick b').allInnerTexts()).join() === '민준이가 아파요,콩이가 아파요', `이름: ${await page.locator('.pick b').allInnerTexts()}`); await look('named');
  await page.click('[data-kind=pet]'); await page.waitForSelector('#list .place');
  expect((await names('#list')).slice(0, 2).join() === '견본나무동물메디컬센터,24시 견본바다동물의료센터', `24시 먼저: ${await names('#list')}`); await look('pet');
  await page.route('**/data/**', (r) => r.abort()); await page.click('#back'); await page.reload();
  await page.click('[data-kind=kid]'); await page.waitForFunction(() => /불러오지 못했습니다/.test(document.querySelector('#result-title').textContent)); await look('offline'); await page.unroute('**/data/**'); await page.click('#back'); await page.click('#holiday'); await until('#list', '견본달빛'); expect((await names('#list')).join() === '견본달빛아동병원,견본밤샘아동병원', `공휴일 미리 보기: ${await names('#list')}`); await page.unroute('**/data/**');
  await page.goto(`${base}kid/sample-gu/`); await page.waitForFunction(() => document.querySelector('[data-at=now]').ariaPressed === 'true'); expect(/2곳 중 문 연 곳은 1곳/.test(await page.innerText('#verdict')), '지금으로 채점'); await page.click('.who-said summary'); await look('region-kid'); expect(await page.locator('.hours button').count() === 112, '헛걸음 시간표'); await page.click('.hours [data-at="6-20"]'); expect(/일요일 20:00/.test(await page.innerText('#sheet-when')), '시간표 칸으로 채점'); await page.click('[data-at=now]');
  await page.click('[data-at="4-21"]'); expect(/1월 1일 금요일 21:00/.test(await page.innerText('#sheet-when')), `금요일 밤: ${await page.innerText('#sheet-when')}`); await page.goto(`${base}kid/sample-gu/?at=2026-12-28T10:00`); expect(/2곳 중 문 연 곳은 2곳/.test(await page.innerText('#verdict')), `공유 주소의 시각: ${await page.innerText('#verdict')}`);
  await page.goto(`${base}kid/clinic/b/`); await page.waitForFunction(() => /22:00까지 진료/.test(document.querySelector('#state').textContent), null, { timeout: 4000 }).catch(() => problems.push(`${width} 실패: 병원 화면의 지금 상태`)); await look('clinic-kid'); await page.goto(`${base}kid/`); await look('kind-kid'); await page.goto(`${base}pet/`); await look('kind-pet'); await page.goto(`${base}pet/clinic/d/`); await look('clinic-pet'); await page.goto(`${base}pet/sample-gu/`); await look('region-pet'); await page.goto(`${base}about/`); await look('about');
  await page.goto(`${base}paper/`); await look('paper'); await page.goto(`${base}paper/?c=x`); expect(await page.locator('#paper-bad').isVisible(), '깨진 QR 안내');
  await page.goto(base); const link = await page.getAttribute('#card-qr', 'href'); await page.goto(new URL(link, base).href); await page.waitForSelector('#paper-rows .slot'); expect(/그대로 쓰셔도/.test(await page.innerText('#paper-title')) && /견본달빛/.test(await page.innerText('#call-now')), `종이 그대로: ${await page.innerText('#paper-title')}`); await look('paper-same');
  await page.route('**/data/kid/*.json', async (r) => { const rows = await (await r.fetch()).json(); for (const x of rows) if (x[1] === '견본달빛아동병원') { x[2] = '02-000-0099'; x[6][6] = [540, 780]; } await r.fulfill({ json: rows }); });
  await page.reload(); await page.waitForSelector('#paper-rows .slot'); expect(/칸이 바뀌었습니다/.test(await page.innerText('#paper-title')) && await page.locator('#paper-rows s').count() > 0, `바뀐 종이: ${await page.innerText('#paper-title')}`); await look('paper-changed'); await page.unroute('**/data/kid/*.json');
  await page.route('**/data/**', (r) => r.abort()); await page.reload(); await page.waitForFunction(() => /불러오지 못했습니다/.test(document.querySelector('#paper-title').textContent)); await page.unroute('**/data/**'); await page.click('#paper-again'); await page.waitForSelector('#paper-rows .slot');
  const denied = await (await browser.newContext({ viewport: { width, height: 844 } })).newPage();
  await denied.goto(base); expect((await denied.innerText('.pick.kid span')) === '가까운 소아과 찾기', '허용 전에는 위치를 쓰지 않음'); await denied.click('[data-kind=pet]'); await denied.waitForFunction(() => /위치를 알 수 없습니다/.test(document.querySelector('#result-title').textContent));
  expect(await denied.locator('#town').isVisible(), '동네 고르기 보임'); await denied.selectOption('#town-pick', '견본'); await denied.waitForSelector('#list .place'); expect((await denied.locator('#list h3').first().innerText()).includes('견본'), '동네를 골라 찾기');
  problems.push(...(await denied.evaluate(audit)).map((b) => `${width} town: ${b}`));
}));
await browser.close(); server.close();
console.log(problems.length ? [...new Set(problems)].join('\n') : '문제 없음');
process.exitCode = problems.length ? 1 : 0;
