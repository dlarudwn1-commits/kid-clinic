// 저장된 자료만으로 앱과 지역 화면을 만든다. 네트워크를 쓰지 않는다.
import { readFile, readdir, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { Resvg } from '@resvg/resvg-js';
import { cellOf, distance } from '../src/geo.mjs';
import { match, isAllDay, isOtherField, isKidClinic } from '../src/names.mjs';
import { withArea } from '../src/public.mjs';
import { ancestry, inRegion, placeWords } from '../src/regions.mjs';
import { toPlace, clinicPath } from '../src/view.mjs';
import { makeCard } from '../src/card.mjs';
import { score, weekTable } from '../src/sheet.mjs';
import { homePage, regionPage, clinicPage, kindPage, paperPage, aboutPage, notFoundPage } from '../src/pages.mjs';
import { ogImage } from './og.mjs';

const { values: args } = parseArgs({ options: { data: { type: 'string', default: 'data' }, out: { type: 'string', default: 'dist' } } });
const at = (...p) => join(args.data, ...p);
const json = async (p, fallback) => (existsSync(p) ? JSON.parse(await readFile(p, 'utf8')) : fallback);

const config = await json(at('config.json'), {});
const siteUrl = (process.env.SITE_URL || config.siteUrl || '').replace(/\/?$/, '/').replace(/^\/$/, '');
const meta = await json(at('public', 'meta.json'), { fetchedAt: null, moon: [] });
const moon = new Set(meta.moon);
const rows = { kid: (await json(at('public', 'kid.json'), [])).filter((r) => !isOtherField(r[1])).map((r) => [...r, moon.has(r[0]) ? 1 : 0, null]), pet: (await json(at('public', 'pet.json'), [])).map((r) => [r[0], r[1], withArea(r[2], r[5]), ...r.slice(3), null, // 진료 시간 자리
     isAllDay(r[1]) ? 1 : 0, null]) };
const regionTree = await json(at('regions.json'), []);
const byId = new Map(regionTree.map((r) => [r.id, r]));
const bySlug = new Map(regionTree.map((r) => [r.slug, r]));
const files = existsSync(at('genrank')) ? (await readdir(at('genrank'))).filter((f) => f.endsWith('.json')).sort() : [];
const ai = files.length ? await json(at('genrank', files.at(-1))) : { week: null, kid: [], pet: [] };

const regions = [];
const clinics = new Map(); // 병원 한 곳에 화면 하나
const tally = {};
const unsure = new Set(); // 이름이 같은 곳이 여럿이라 AI가 어디를 말했는지 모르는 병원
const asked = []; // [분야, 질문, 그 지역의 병원들]
for (const kind of ['kid', 'pet']) {
  let [hit, all] = [0, 0];
  for (const entry of ai[kind]) {
    const region = bySlug.get(entry.slug);
    if (!region) continue;
    const chain = ancestry(region, byId);
    const near = rows[kind].filter((r) => inRegion(r[5], chain)).map((row) => ({ name: row[1], row }));
    const words = placeWords(region);
    asked.push([kind, [entry.question, entry.slug], near]);
    const items = entry.names.map((n) => {
      const found = match(n.name, near, kind, words);
      if (found.hits.length > 1) for (const h of found.hits) unsure.add(h.row[0]);
      // 같은 이름이 여러 곳이면 AI가 어느 곳을 말했는지 알 수 없으므로 표시를 붙이지 않는다.
      if (found.hits.length === 1) {
        const { row } = found.hits[0];
        if (!row[8] || row[8][1] < n.answers) row[8] = [n.slug, n.answers, entry.answers];
        if (kind === 'pet' && isAllDay(n.name) && !row[7]) row[7] = 2;
      }
      all += 1; hit += found.hits.length ? 1 : 0;
      return { ...n, allDay: isAllDay(n.name), places: found.hits.map((h) => toPlace(kind, h.row)) };
    });
    const region_ = { kind, slug: entry.slug, name: entry.question.split(/ (소아과|동물병원)/)[0], week: entry.week, question: entry.question, answers: entry.answers, items };
    for (const x of items) {
      if (x.places.length !== 1) continue;
      const { id } = x.places[0];
      if (!clinics.has(`${kind}${id}`)) clinics.set(`${kind}${id}`, { path: clinicPath(kind, x.slug), dir: `${kind}/clinic/${x.slug}/`, row: near.find((n) => n.row[0] === id).row, kind, said: [] });
      const c = clinics.get(`${kind}${id}`);
      x.page = c.path;
      c.said.push({ region: region_, name: x, ais: (entry.by ?? []).filter(([, slugs]) => slugs.includes(x.slug)).map(([m]) => m) });
    }
    const index = new Map(items.map((x, i) => [x.slug, i]));
    region_.sheet = { kind, slug: entry.slug, question: entry.question, week: entry.week, items: items.map((x) => ({ n: x.name, s: x.slug, p: x.page ?? null, ...(kind === 'kid' ? { h: x.page ? x.places[0].hours : null } : { a: x.places[0]?.allDay || x.allDay })})), by: (entry.by ?? []).map(([m, slugs]) => [m, slugs.map((s) => index.get(s))]).filter(([, ids]) => ids.length) };
    regions.push(region_);
  }
  tally[kind] = `${hit}/${all}`;
}
// 물어본 지역 안에 있는데 어느 AI 답에서도 찾지 못한 병원
for (const [kind, question, near] of asked) for (const { row } of near) if (!row[8] && !unsure.has(row[0])) row[9] ??= question;
// 위치를 쓸 수 없을 때 고를 동네와 그 가운데 자리(AI가 말한 병원들의 중앙값)
const mid = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const towns = [...Map.groupBy(regions, (r) => r.name)].map(([name, rs]) => {
  const ps = rs.flatMap((r) => r.items.flatMap((x) => (x.places.length === 1 ? x.places : [])));
  const asked = rs.find((r) => r.kind === 'kid');
  return ps.length ? [name, mid(ps.map((p) => p.lat)), mid(ps.map((p) => p.lon)), asked ? [asked.question, asked.slug] : null] : null;
}).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0], 'ko'));
// 동네마다 응급표 한 장
const around = (kind, me) => rows[kind].map((row) => [row, distance(me, { lat: row[3], lon: row[4] })]).filter(([, km]) => km <= 20).sort((a, b) => a[1] - b[1]).map(([row, km]) => ({ ...toPlace(kind, row), km }));
const cards = new Map(towns.map(([name, lat, lon, ask]) => [name, { ask, card: makeCard(around('kid', { lat, lon }), around('pet', { lat, lon })) }]));
const homeTown = cards.has('분당') ? '분당' : towns[0]?.[0];
regions.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
// AI가 말한 소아과 가운데 일요일 저녁 8시에도 여는 곳
const said = rows.kid.filter((r) => r[8]);
const fact = said.length ? { all: said.length, sunday: said.filter((r) => r[6][6]).length, night: said.filter((r) => r[6][6]?.[0] <= 1200 && r[6][6][1] > 1200).length } : null;
// AI별로, 말한 소아과 가운데 일요일 저녁 8시에 여는 곳. 여러 동네에서 말한 같은 병원은 한 번만 센다.
const sundayNight = ai.week ? new Date(`${ai.week}T20:00:00+09:00`) : null;
const heard = new Map();
for (const r of regions.filter((x) => x.kind === 'kid')) {
  const { marks } = score(r.sheet, sundayNight);
  for (const [m, ids] of r.sheet.by) for (const i of ids) if (marks[i] !== 'none') { if (!heard.has(m)) heard.set(m, new Map()); heard.get(m).set(r.sheet.items[i].p, marks[i]); }
}
const exam = [...heard].map(([m, seen]) => ({ ai: m, all: seen.size, open: [...seen.values()].filter((v) => v === 'open').length })).sort((a, b) => a.ai.localeCompare(b.ai));
// 일요일 저녁 8시에, AI가 말한 소아과 가운데 여는 곳이 하나도 없는 동네
const kidRegions = regions.filter((r) => r.kind === 'kid' && r.sheet.by.length);
const shut = kidRegions.map((r) => ({ slug: r.slug, name: r.name, ...score(r.sheet, sundayNight).total, week: weekTable(r.sheet) })).filter((r) => r.all && !r.open);
// 이전 주 답에 나온 이름 가운데 이번 주에 사라진 것. 두 주에 모두 잰 AI와 동네만 견준다.
const past = existsSync(at('genrank', 'past')) ? (await readdir(at('genrank', 'past'))).filter((f) => f.endsWith('.json') && f.slice(0, 10) < ai.week).sort() : [];
let churn = null;
if (past.length) {
  const before = await json(at('genrank', 'past', past[0]));
  const seen = { all: 0, gone: 0, towns: 0 };
  const models = new Set();
  for (const b of before.kid) {
    const n = ai.kid.find((x) => x.slug === b.slug);
    if (!n?.by) continue;
    const both = b.by.map(([m]) => m).filter((m) => n.by.some(([x]) => x === m));
    const names = (by) => new Set(by.filter(([m]) => both.includes(m)).flatMap(([, s]) => s));
    const [was, is] = [names(b.by), names(n.by)];
    if (!both.length) continue;
    both.forEach((m) => models.add(m));
    seen.towns += 1; seen.all += was.size; seen.gone += [...was].filter((x) => !is.has(x)).length;
  }
  if (seen.all) churn = { week: before.week, models: models.size, ...seen };
}
const log = (await json(at('public', 'changes.json'), [])).filter((c) => !isOtherField(c.name));
const kidLog = log.filter((c) => isKidClinic(c.name) && c.hours.some(([i]) => i < 7));
const changes = { count: new Set(log.map((c) => c.id)).size, from: log[0]?.date, to: log.at(-1)?.date, example: kidLog.at(-1) ?? null };
const publicDay = new Date(Date.parse(meta.fetchedAt ?? '2026-12-27T00:00:00Z') + 9 * 3600e3).toISOString().slice(0, 10);
const ctx = { siteUrl, churn, changes, publicDay, cards, homeTown, fact, exam, shut, asked: kidRegions.length, models: ai.models ?? {}, fixture: Boolean(config.fixture), repoUrl: config.repoUrl ?? null, week: ai.week, publicAt: meta.fetchedAt, regions };

await rm(args.out, { recursive: true, force: true });
for (const d of ['', 'lib', 'og', 'fonts', 'data/kid', 'data/pet']) await mkdir(join(args.out, d), { recursive: true });
await cp('site', args.out, { recursive: true });
for (const f of ['geo', 'hours', 'names', 'view', 'sheet', 'card', 'paper', 'qr']) await writeFile(join(args.out, 'lib', `${f}.js`), (await readFile(`src/${f}.mjs`, 'utf8')).replace(/(from '\.\/\w+)\.mjs'/g, "$1.js'").replace("from 'qrcode-generator'", "from './qrcode.js'"));
await cp('node_modules/qrcode-generator/dist/qrcode.mjs', join(args.out, 'lib', 'qrcode.js'));

const cells = {};
for (const kind of ['kid', 'pet']) {
  const groups = Map.groupBy(rows[kind], (r) => cellOf({ lat: r[3], lon: r[4] }));
  for (const [c, list] of groups) await writeFile(join(args.out, 'data', kind, `${c}.json`), JSON.stringify(list));
  cells[kind] = [...groups.keys()].sort();
}
await writeFile(join(args.out, 'data', 'info.json'), JSON.stringify({ week: ai.week, publicAt: publicDay, cells, towns }));

const pages = [['', homePage(ctx)], ['about/', aboutPage(ctx)], ...(cards.size ? [['paper/', paperPage(ctx)]] : []), ...['kid', 'pet'].map((k) => [`${k}/`, kindPage(ctx, k)]), ...regions.map((r) => [`${r.kind}/${r.slug}/`, regionPage(ctx, r)]), ...[...clinics.values()].map((c) => [c.dir, clinicPage(ctx, { ...c, p: toPlace(c.kind, c.row) }), c.path])];
for (const [path, html] of pages) {
  await mkdir(join(args.out, path), { recursive: true });
  await writeFile(join(args.out, path, 'index.html'), html);
}
await writeFile(join(args.out, '404.html'), notFoundPage(ctx));
await writeFile(join(args.out, '.nojekyll'), '');

const note = '출처: GenRank.com, 국립중앙의료원, 행정안전부';
await writeFile(join(args.out, 'og', 'home.png'), await ogImage({ lines: ['아야어여', '냉장고에 붙이는 응급표'], note }));
for (const r of regions) await writeFile(join(args.out, 'og', `${r.kind}-${r.slug}.png`), await ogImage({ lines: r.kind === 'kid' ? [`${r.name} 소아과,`, '일요일에도 여나요?'] : [`${r.name} 동물병원,`, '밤에도 여나요?'], note, pet: r.kind === 'pet' }));
const icon = await readFile('site/icon.svg', 'utf8');
for (const s of [192, 512]) await writeFile(join(args.out, `icon-${s}.png`), new Resvg(icon, { fitTo: { mode: 'width', value: s } }).render().asPng());

let fontCss = '';
for (const [pkg, weights] of [['jua', ['400']], ['ibm-plex-sans-kr', ['400', '600']]]) {
  const root = join('node_modules/@fontsource', pkg);
  for (const w of weights) {
    const css = (await readFile(join(root, `${w}.css`), 'utf8')).replace(/,\s*url\([^)]*\.woff\) format\('woff'\)/g, '');
    for (const [, f] of css.matchAll(/url\(\.\/files\/([^)]+\.woff2)\)/g)) await cp(join(root, 'files', f), join(args.out, 'fonts', f));
    fontCss += css.replaceAll('./files/', './fonts/');
  }
  await cp(join(root, 'LICENSE'), join(args.out, 'fonts', `${pkg}-LICENSE.txt`));
}
await writeFile(join(args.out, 'fonts.css'), fontCss);

// 앱 틀이 바뀌면 저장해 둔 것을 새로 받게 한다.
const hash = createHash('sha256');
for (const f of ['index.html', 'app.js', 'style.css', 'fonts.css', 'lib/view.js', 'lib/hours.js', 'lib/geo.js', 'lib/names.js', 'lib/sheet.js', 'lib/card.js', 'lib/paper.js', 'lib/qr.js', 'card.js', 'paper.js']) hash.update(await readFile(join(args.out, f)));
await writeFile(join(args.out, 'sw.js'), (await readFile('site/sw.js', 'utf8')).replace('__VERSION__', hash.digest('hex').slice(0, 10)));

if (siteUrl && !ctx.fixture) {
  await writeFile(join(args.out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([p, , url]) => `<url><loc>${siteUrl}${url ?? p}</loc></url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(args.out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
}
console.log(`소아과 ${rows.kid.length}곳, 동물병원 ${rows.pet.length}곳, 지역 화면 ${regions.length}개, 병원 화면 ${clinics.size}개. AI가 말한 이름을 찾은 수: 소아과 ${tally.kid}, 동물병원 ${tally.pet}`);
