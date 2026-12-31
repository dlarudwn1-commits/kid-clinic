import { readFile, writeFile } from 'node:fs/promises';
import { inRegion, ancestry, placeWords } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, ''); let calls = 0, bad = 0;
const ask = async (svc, name, prov) => {
  const url = `https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', 'cond[BPLC_NM::LIKE]': name, 'cond[ROAD_NM_ADDR::LIKE]': prov })}`;
  for (let i = 0; i < 3; i += 1) { try { calls += 1; const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); const b = JSON.parse(await r.text()).response?.body; if (b) return [b.items?.item ?? []].flat(); } catch {} await new Promise((s) => setTimeout(s, 800)); }
  bad += 1; return null;
};
const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').replace(/주식회사|\(주\)|㈜/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const { regions, questions } = JSON.parse(await readFile('data/food.json', 'utf8')); const byId = new Map(regions.map((r) => [r.id, r]));
const jobs = questions.flatMap((q) => q.names.map((n) => ({ ...n, leaf: q.leaf, text: q.text, of: q.of, week: q.week, region: q.region }))).sort((a, b) => (a.slug + a.region).split('').reverse().join('').localeCompare((b.slug + b.region).split('').reverse().join('')));
const T0 = Date.now();
async function look(j) {
  const r = byId.get(j.region); const chain = ancestry(r, byId); const sido = chain.find((x) => x.level === 'sido')?.name_ko ?? ''; const prov = /^(충청|경상)/.test(sido) ? sido : /^전라남도/.test(sido) ? '전' : sido.slice(0, 2);
  let base = j.name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(); const words = placeWords(r); const cand = new Set([base]);
  for (const c of [...cand]) { const m = c.match(/^(.+?)\s+\S*(본점|직영점|점|본관|별관)$/); if (m) cand.add(m[1]); }
  for (const w of words) for (const c of [...cand]) { if (c.startsWith(`${w} `)) cand.add(c.slice(w.length).trim()); if (c.endsWith(` ${w}`)) cand.add(c.slice(0, -w.length).trim()); }
  const wants = [...new Set([...cand].map(norm))].filter((x) => x.length >= 2); if (!wants.length) return { ...j, how: 'skip' };
  const short = [...cand].sort((a, b) => a.length - b.length)[0]; const rows = new Map(); let failed = false;
  const pull = async (svc, t) => { const x = await ask(svc, t, prov); if (!x) failed = true; for (const y of x ?? []) rows.set(y.MNG_NO, y); };
  const near = () => [...rows.values()].filter((x) => inRegion(x.ROAD_NM_ADDR || x.LOTNO_ADDR || '', chain));
  const open = () => near().filter((x) => x.SALS_STTS_CD === '01' && wants.some((w) => { const b = norm(x.BPLC_NM); return b === w || (w.length >= 3 && b.includes(w)) || (b.length >= 3 && w.includes(b)); }));
  await pull('general_restaurants', short); if (!open().length) await pull('rest_cafes', short);
  if (!open().length && /\s/.test(short)) { await pull('general_restaurants', short.replace(/\s/g, '')); if (!open().length) await pull('rest_cafes', short.replace(/\s/g, '')); }
  if (open().length) return { ...j, how: '영업' };
  const longest = short.split(' ').sort((a, b) => b.length - a.length)[0]; if (longest !== short && longest.length >= 2) { await pull('general_restaurants', longest); await pull('rest_cafes', longest); if (open().length) return { ...j, how: '영업' }; }
  const shut = near().filter((x) => x.SALS_STTS_CD !== '01' && wants.includes(norm(x.BPLC_NM))).sort((a, b) => String(b.CLSBIZ_YMD).localeCompare(String(a.CLSBIZ_YMD)));
  if (failed) return { ...j, how: '조회실패' };
  if (!shut.length) return { ...j, how: '못 찾음' };
  const s = shut[0]; return { ...j, how: '폐업만', count: shut.length, reg: s.BPLC_NM, open: s.LCPMT_YMD, shut: s.CLSBIZ_YMD, state: s.SALS_STTS_NM, addr: s.ROAD_NM_ADDR || s.LOTNO_ADDR, kind: s.BZSTAT_SE_NM };
}
const out = []; let i = 0; await Promise.all(Array.from({ length: 12 }, async () => { while (i < jobs.length && Date.now() - T0 < 240000) { const j = jobs[i++]; out.push(await look(j).catch((e) => ({ ...j, how: '오류 ' + e.message.replace(key, '').slice(0, 60) }))); } }));
const c = {}; for (const x of out) c[x.how] = (c[x.how] ?? 0) + 1; console.log('결과', JSON.stringify(c), 'calls', calls, 'bad', bad, '본 이름', out.length, '/', jobs.length, '초', Math.round((Date.now() - T0) / 1000));
await writeFile('data/shut.json', JSON.stringify(out.filter((x) => x.how === '폐업만'), null, 1)); await writeFile('data/shut-count.json', JSON.stringify({ c, all: out.map((x) => [x.name, x.how, x.leaf, x.region]) }));
