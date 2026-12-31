import { readFile, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { inRegion, ancestry, placeWords } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, ''); let rests = 0, calls = 0, bad = 0, row = 0, why = ''; const T0 = Date.now(); const min = () => ((Date.now() - T0) / 60000).toFixed(1);
const SVC = ['general_restaurants', 'rest_cafes', 'bakeries'];
const ask = async (svc, p) => { for (let i = 0; i < 4; i += 1) { try { calls += 1; const r = await fetch(`https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', ...p })}`, { signal: AbortSignal.timeout(40000) }); const b = JSON.parse(await r.text()).response?.body; if (b) { row = 0; return { total: b.totalCount, rows: [b.items?.item ?? []].flat() }; } } catch (e) { why = e.cause?.code ?? e.message.slice(0, 40).replace(key, ''); } await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } bad += 1; row += 1; if (row >= 3 && rests < 8) { rests += 1; row = 0; console.log('쉬는 중', rests, calls); await save(); await new Promise((s) => setTimeout(s, 150000)); return ask(svc, p); } if (row >= 3) { console.log('연달아 실패해 멈춤', calls); await save(); process.exit(1); } return null; };
const pool = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); };
const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').replace(/주식회사|㈜/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const { regions, questions } = JSON.parse(await readFile('data/food.json', 'utf8')); const byId = new Map(regions.map((r) => [r.id, r]));
const places = questions.flatMap((q) => q.names.map((n) => {
  const r = byId.get(q.region); const chain = ancestry(r, byId); const base = n.name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(); const cand = new Set([base]);
  const m = base.match(/^(.+?)\s+\S*(본점|직영점|점|본관|별관)$/); if (m) cand.add(m[1]);
  for (const w of placeWords(r)) for (const c of [...cand]) { if (c.startsWith(`${w} `)) cand.add(c.slice(w.length).trim()); if (c.endsWith(` ${w}`)) cand.add(c.slice(0, -w.length).trim()); }
  return { ...n, leaf: q.leaf, qslug: `${q.leaf}--${r.slug}`, text: q.text, of: q.of, week: q.week, region: r.id, chain, full: norm(base), wants: [...new Set([...cand].map(norm))].filter((x) => x.length >= 2) };
}));
const index = new Map(); for (const p of places) for (const w of p.wants) index.set(w, [...(index.get(w) ?? []), p]);
console.log('이름', places.length, '질문', questions.length);
const hits = []; const done = []; const lack = []; const part = process.env.PART; const save = () => writeFile(`data/part-${part.replace(/,/g, '_')}.json`, JSON.stringify({ done, lack, hits }));
let seen = 0; const take = (svc, rows) => { for (const x of rows) { seen += 1; for (const p of index.get(norm(x.BPLC_NM)) ?? []) if (inRegion(x.ROAD_NM_ADDR || x.LOTNO_ADDR || '', p.chain)) hits.push({ p: { name: p.name, slug: p.slug, n: p.n, of: p.of, leaf: p.leaf, qslug: p.qslug, text: p.text, region: p.region, full: p.full, wants: p.wants }, svc, x: Object.fromEntries(['BPLC_NM', 'BZSTAT_SE_NM', 'LCPMT_YMD', 'CLSBIZ_YMD', 'ROAD_NM_ADDR', 'LOTNO_ADDR', 'CRD_INFO_X', 'CRD_INFO_Y', 'MNG_NO', 'SALS_STTS_NM'].map((k) => [k, x[k]])) }); } };
for (const [m, svc, i] of JSON.parse(process.env.LACK || '[]')) { const a = await ask(svc, { 'cond[CLSBIZ_YMD::LIKE]': m, pageNo: i }); if (a) take(svc, a.rows); else lack.push([m, svc, i]); }
for (const m of part.split(',')) { const pages = []; for (const svc of SVC) { const a = await ask(svc, { 'cond[CLSBIZ_YMD::LIKE]': m }); if (!a) { lack.push([m, svc, 1]); continue; } take(svc, a.rows); for (let i = 2; i <= Math.ceil(a.total / 100); i += 1) pages.push([svc, i]); } await pool(pages, 2, async ([svc, i]) => { const a = await ask(svc, { 'cond[CLSBIZ_YMD::LIKE]': m, pageNo: i }); if (a) take(svc, a.rows); else lack.push([m, svc, i]); }); done.push(m); await save(); console.log('달', m, '본 폐업', seen, '겹침', hits.length, 'calls', calls, 'bad', bad, why, min(), '분'); }
