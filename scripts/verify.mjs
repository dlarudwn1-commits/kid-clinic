import { readFile, writeFile, readdir } from 'node:fs/promises';
import { inRegion, ancestry } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, ''); let rests = 0, calls = 0, row = 0, why = ''; const T0 = Date.now();
const SVC = ['general_restaurants', 'rest_cafes', 'bakeries']; const [K, N] = (process.env.PART ?? '0/1').split('/').map(Number);
const out = []; const save = () => writeFile(`data/verified-${K}.json`, JSON.stringify(out));
const ask = async (svc, p) => { for (let i = 0; i < 4; i += 1) { try { calls += 1; const r = await fetch(`https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', 'cond[SALS_STTS_CD::EQ]': '01', ...p })}`, { signal: AbortSignal.timeout(40000) }); const b = JSON.parse(await r.text()).response?.body; if (b) { row = 0; return { total: b.totalCount, rows: [b.items?.item ?? []].flat() }; } } catch (e) { why = e.cause?.code ?? e.name; } await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } row += 1; if (row >= 3 && rests < 8) { rests += 1; row = 0; console.log('쉬는 중', rests, calls); await save(); await new Promise((s) => setTimeout(s, 150000)); return ask(svc, p); } if (row >= 3) { console.log('연달아 실패해 멈춤', why); await save(); process.exit(1); } return null; };
const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').replace(/주식회사|㈜/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const { regions } = JSON.parse(await readFile('data/food.json', 'utf8')); const byId = new Map(regions.map((r) => [r.id, r]));
const hits = (await Promise.all((await readdir('data')).filter((f) => /^part-/.test(f)).map(async (f) => JSON.parse(await readFile(`data/${f}`, 'utf8')).hits))).flat();
const cands = new Map(); for (const h of hits) { const k = `${h.p.slug}|${h.p.region}`; const c = cands.get(k); const better = (a, b) => (norm(a.x.BPLC_NM) === a.p.full) - (norm(b.x.BPLC_NM) === b.p.full) || String(a.x.CLSBIZ_YMD).localeCompare(String(b.x.CLSBIZ_YMD)); if (!c || better(h, c) > 0) cands.set(k, h); }
const list = [...cands.entries()].sort((a, b) => a[0].localeCompare(b[0])).filter((_, i) => i % N === K).map((x) => x[1]); console.log('후보', cands.size, '이번', list.length); let i = 0;
await Promise.all([1, 2].map(async () => { while (i < list.length) { const { p, svc, x } = list[i++];
  const chain = ancestry(byId.get(p.region), byId); const raw = String(x.BPLC_NM).replace(/\([^)]*\)/g, ' ').trim(); const sido = (x.ROAD_NM_ADDR || x.LOTNO_ADDR).split(' ')[0].slice(0, 2); const road = (x.ROAD_NM_ADDR || '').match(/\S+(?:로|길)\S* (?:지하 ?)?\d+(?:-\d+)?/)?.[0]; let failed = false; const same = new Map(); const spot = new Map();
  const first = raw.split(' ')[0]; const shortWant = [...p.wants].sort((a, b) => a.length - b.length)[0]; const terms = [first.length >= 2 ? first : raw];
  for (const s of SVC) {
    for (const t of terms) { const a = await ask(s, { 'cond[BPLC_NM::LIKE]': t, 'cond[ROAD_NM_ADDR::LIKE]': sido }); if (!a || a.total > 100) failed ||= !a; for (const y of a?.rows ?? []) same.set(y.MNG_NO, y); if (a?.total > 100) { const b = await ask(s, { 'cond[BPLC_NM::LIKE]': raw, 'cond[ROAD_NM_ADDR::LIKE]': sido }); if (!b) failed = true; for (const y of b?.rows ?? []) same.set(y.MNG_NO, y); } }
    if (road) { const a = await ask(s, { 'cond[ROAD_NM_ADDR::LIKE]': road }); if (!a) failed = true; for (const y of a?.rows ?? []) if (String(y.ROAD_NM_ADDR).startsWith(sido) && new RegExp(`${road}(?:,| |$)`).test(y.ROAD_NM_ADDR)) spot.set(y.MNG_NO, y); }
  }
  const alive = [...same.values()].filter((y) => inRegion(y.ROAD_NM_ADDR || y.LOTNO_ADDR || '', chain) && p.wants.some((w) => { const b = norm(y.BPLC_NM); return b === w || (w.length >= 3 && b.includes(w)) || (b.length >= 3 && w.includes(b)); }));
  const brief = (y) => [y.BPLC_NM, y.LCPMT_YMD, y.ROAD_NM_ADDR];
  out.push({ name: p.name, slug: p.slug, n: p.n, of: p.of, leaf: p.leaf, q: p.qslug, text: p.text, region: p.region, exact: norm(x.BPLC_NM) === p.full, reg: x.BPLC_NM, svc, kind: x.BZSTAT_SE_NM, from: x.LCPMT_YMD, shut: x.CLSBIZ_YMD, state: x.SALS_STTS_NM, addr: x.ROAD_NM_ADDR || x.LOTNO_ADDR, x: x.CRD_INFO_X, y: x.CRD_INFO_Y, id: x.MNG_NO, failed, road: road ?? null, alive: alive.map(brief).slice(0, 5), spot: [...spot.values()].map(brief).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 15) });
  if (out.length % 25 === 0) { await save(); console.log('확인', out.length, 'calls', calls, Math.round((Date.now() - T0) / 1000), '초'); }
} }));
await save(); console.log('끝', out.length, 'calls', calls);
