import { readFile, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { inRegion, ancestry, placeWords } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, ''); let calls = 0, bad = 0; const T0 = Date.now(); const min = () => ((Date.now() - T0) / 60000).toFixed(1);
const SVC = ['general_restaurants', 'rest_cafes', 'bakeries'];
const ask = async (svc, p) => { for (let i = 0; i < 6; i += 1) { try { calls += 1; const r = await fetch(`https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', ...p })}`, { signal: AbortSignal.timeout(40000) }); const b = JSON.parse(await r.text()).response?.body; if (b) return { total: b.totalCount, rows: [b.items?.item ?? []].flat() }; } catch {} await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } bad += 1; return null; };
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
const hits = []; const months = []; for (let y = 2025; y <= 2026; y += 1) for (let m = 1; m <= 12; m += 1) months.push(`${y}-${String(m).padStart(2, '0')}`);
let seen = 0; const take = (svc, rows) => { for (const x of rows) { seen += 1; for (const p of index.get(norm(x.BPLC_NM)) ?? []) if (inRegion(x.ROAD_NM_ADDR || x.LOTNO_ADDR || '', p.chain)) hits.push({ p, svc, x }); } };
for (const m of months) { const pages = []; for (const svc of SVC) { const a = await ask(svc, { 'cond[CLSBIZ_YMD::LIKE]': m }); if (!a) { console.log('빠짐', svc, m); continue; } take(svc, a.rows); for (let i = 2; i <= Math.ceil(a.total / 100); i += 1) pages.push([svc, i]); } await pool(pages, 10, async ([svc, i]) => { const a = await ask(svc, { 'cond[CLSBIZ_YMD::LIKE]': m, pageNo: i }); if (a) take(svc, a.rows); }); console.log('달', m, '본 폐업', seen, '겹침', hits.length, 'calls', calls, 'bad', bad, min(), '분'); }
// 같은 지역에 같은 이름으로 영업 중인 곳이 있는지, 그 자리에 새 신고가 있는지
const cands = new Map(); for (const h of hits) { const k = `${h.p.slug}|${h.p.region}`; const c = cands.get(k); if (!c || String(h.x.CLSBIZ_YMD) > String(c.x.CLSBIZ_YMD)) cands.set(k, h); }
console.log('후보', cands.size); const out = [];
await pool([...cands.values()], 10, async ({ p, svc, x }) => {
  const short = [...p.wants].sort((a, b) => a.length - b.length)[0]; const raw = String(x.BPLC_NM).replace(/\([^)]*\)/g, ' ').trim(); const sido = (x.ROAD_NM_ADDR || x.LOTNO_ADDR).split(' ')[0].slice(0, 2); const addr = x.ROAD_NM_ADDR || ''; const road = addr.match(/\S+(?:로|길)\S* (?:지하 ?)?\d+(?:-\d+)?/)?.[0]; let failed = false; const same = new Map(); const spot = new Map();
  const terms = [...new Set([raw, raw.split(' ')[0].length >= 2 ? raw.split(' ')[0] : raw, short.slice(0, Math.max(3, Math.min(short.length, 4)))])];
  for (const s of SVC) { for (const t of terms) { const a = await ask(s, { 'cond[BPLC_NM::LIKE]': t, 'cond[SALS_STTS_CD::EQ]': '01', 'cond[ROAD_NM_ADDR::LIKE]': sido }); if (!a) failed = true; for (const y of a?.rows ?? []) same.set(y.MNG_NO, y); } if (road) { const a = await ask(s, { 'cond[ROAD_NM_ADDR::LIKE]': road, 'cond[SALS_STTS_CD::EQ]': '01' }); if (!a) failed = true; for (const y of a?.rows ?? []) if (String(y.ROAD_NM_ADDR).startsWith(sido) && new RegExp(`${road}(?:,| |$)`).test(y.ROAD_NM_ADDR)) spot.set(y.MNG_NO, y); } }
  const alive = [...same.values()].filter((y) => inRegion(y.ROAD_NM_ADDR || y.LOTNO_ADDR || '', p.chain) && p.wants.some((w) => { const b = norm(y.BPLC_NM); return b === w || (w.length >= 3 && b.includes(w)) || (b.length >= 3 && w.includes(b)); }));
  out.push({ name: p.name, slug: p.slug, n: p.n, of: p.of, q: p.qslug, text: p.text, region: p.region, exact: norm(x.BPLC_NM) === p.full, reg: x.BPLC_NM, svc, kind: x.BZSTAT_SE_NM, from: x.LCPMT_YMD, shut: x.CLSBIZ_YMD, addr: x.ROAD_NM_ADDR || x.LOTNO_ADDR, jibun: x.LOTNO_ADDR, x: x.CRD_INFO_X, y: x.CRD_INFO_Y, id: x.MNG_NO, failed, noroad: !road, alive: alive.map((y) => [y.BPLC_NM, y.LCPMT_YMD, y.ROAD_NM_ADDR]).slice(0, 4), spot: [...spot.values()].map((y) => [y.BPLC_NM, y.LCPMT_YMD, y.ROAD_NM_ADDR]).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 12) });
});
await writeFile('data/closed.json', JSON.stringify(out)); console.log('끝', out.length, 'calls', calls, 'bad', bad, min(), '분');
