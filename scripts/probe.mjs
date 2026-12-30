import { createClient } from '../src/genrank.mjs';
import { inRegion, ancestry, placeWords } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, '');
let calls = 0, bad = 0, over = 0;
const api = async (svc, params) => {
  const url = `https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', ...params })}`;
  for (let i = 0; i < 3; i += 1) {
    try { calls += 1; const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); const j = JSON.parse(await r.text()); const b = j.response?.body; if (b) { if (b.totalCount > 100) over += 1; return [b.items?.item ?? []].flat(); } } catch {}
    await new Promise((s) => setTimeout(s, 800));
  }
  bad += 1; return null;
};
const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const strip = (s) => norm(s).replace(/(본점|직영점|본관|별관)$/, '');
const pool = async (list, n, f) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; out[k] = await f(list[k]); } })); return out; };
const get = createClient(process.env.GENRANK_API_KEY);
const { regions } = await get('/regions');
const byId = new Map(regions.map((r) => [r.id, r]));
const sidoOf = (r) => ancestry(r, byId).find((x) => x.level === 'sido');
const PLAN = { 'places-dining-korean': 5, 'places-dining-chinese': 3, 'places-dining-japanese': 2, 'places-dining-western': 2, 'places-cafes': 3 };
const jobs = [];
for (const [leaf, n] of Object.entries(PLAN)) {
  const rs = regions.filter((x) => x.leaves.some((l) => l.key === leaf && l.published));
  // 일정한 간격으로 뽑아 고르는 사람의 입맛이 끼지 않게 한다
  const picked = Array.from({ length: n }, (_, i) => rs[Math.floor((i + 0.5) * rs.length / n)]);
  for (const r of picked) {
    const a = await get(`/questions/${leaf}--${r.slug}/results`);
    const names = new Map();
    for (const x of a.responses.filter((y) => y.status === 'ok')) for (const e of new Map((x.entities ?? []).map((y) => [y.id, y])).values()) names.set(e.id, { name: e.name, n: (names.get(e.id)?.n ?? 0) + 1 });
    for (const e of names.values()) jobs.push({ leaf, r, ...e });
  }
}
const seek = async (j) => {
  const chain = ancestry(j.r, byId); const words = placeWords(j.r);
  const base = j.name.replace(/\([^)]*\)/g, ' ').trim().replace(/\s+/g, ' ');
  const cand = new Set([base, base.replace(/\s*(본점|직영점|본관|별관)$/, '')]);
  for (const w of words) for (const c of [...cand]) { if (c.startsWith(`${w} `)) cand.add(c.slice(w.length).trim()); if (c.endsWith(`${w}점`)) cand.add(c.slice(0, -w.length - 1).trim()); }
  const m = base.match(/^(.+?)\s+\S+점$/); if (m) cand.add(m[1]);
  const wants = [...cand].map(strip).filter((x) => x.length >= 2);
  const terms = [...new Set([...cand].flatMap((c) => [c, c.replace(/\s/g, '')]))].filter((x) => norm(x).length >= 2);
  // 띄어쓰기가 다르게 등록된 경우: 가장 긴 낱말로도 찾는다
  const longest = base.split(' ').sort((a, b) => b.length - a.length)[0]; if (longest.length >= 2) terms.push(longest);
  const rows = new Map(); let failed = false;
  for (const svc of ['general_restaurants', 'rest_cafes']) {
    for (const t of new Set(terms)) { const r = await api(svc, { 'cond[BPLC_NM::LIKE]': t, 'cond[ROAD_NM_ADDR::LIKE]': PROV(j.r) }); if (!r) { failed = true; continue; } for (const x of r) rows.set(x.MNG_NO, x); }
  }
  const near = [...rows.values()].filter((x) => inRegion(x.ROAD_NM_ADDR || x.LOTNO_ADDR || '', chain));
  const exact = near.filter((x) => wants.includes(strip(x.BPLC_NM)) || wants.includes(strip(String(x.BPLC_NM).replace(/\([^)]*\)/g, ''))));
  const loose = near.filter((x) => { const b = strip(x.BPLC_NM); return wants.some((w) => w.length >= 3 && (b.startsWith(w) || b.endsWith(w))); });
  const open = (l) => l.filter((x) => x.SALS_STTS_CD === '01');
  const pick = open(exact).length ? ['정확', open(exact)] : open(loose).length ? ['비슷', open(loose)] : exact.length ? ['폐업만', exact] : ['없음', []];
  return { ...j, how: pick[0], hits: pick[1], failed };
};
const PROV = (r) => { const t = sidoOf(r)?.name_ko ?? ''; return ({ 충청북도: '충청북도', 충청남도: '충청남도', 경상북도: '경상북도', 경상남도: '경상남도', 전라남도: '' })[t] ?? t.slice(0, 2); };
const t = await api('general_restaurants', { 'cond[BPLC_NM::LIKE]': '진주회관', 'cond[ROAD_NM_ADDR::LIKE]': '서울' });
console.log('LIKE', t?.length, (t ?? []).slice(0, 4).map((x) => `${x.BPLC_NM} ${x.LCPMT_YMD} ${x.SALS_STTS_NM} ${x.ROAD_NM_ADDR}`).join(' / '));
const res = await pool(jobs, 10, seek);
const sum = (l) => { const c = {}; for (const x of l) { const k = x.how === '정확' || x.how === '비슷' ? `${x.how}${x.hits.length === 1 ? '1곳' : '여러곳'}` : x.how; c[k] = (c[k] ?? 0) + 1; } return JSON.stringify(c); };
for (const leaf of Object.keys(PLAN)) { const l = res.filter((x) => x.leaf === leaf); console.log('LEAF', leaf, l.length, sum(l)); }
const by = new Map(); for (const x of res) { const k = `${x.leaf}--${x.r.name_ko}`; by.set(k, [...(by.get(k) ?? []), x]); }
for (const [k, l] of by) console.log('Q', k, l.length, sum(l), '| 못 찾음:', l.filter((x) => x.how === '없음').map((x) => x.name).slice(0, 12).join(', '));
console.log('ALL', res.length, sum(res), '| 두 AI 이상:', res.filter((x) => x.n > 1).length, sum(res.filter((x) => x.n > 1)), '| 조회실패', res.filter((x) => x.failed).length, 'calls', calls, 'bad', bad, '100건넘음', over);
const one = res.filter((x) => /정확|비슷/.test(x.how) && x.hits.length === 1);
const dec = {}; for (const x of one) { const d = `${String(x.hits[0].LCPMT_YMD).slice(0, 3)}0`; dec[d] = (dec[d] ?? 0) + 1; } console.log('DEC', JSON.stringify(dec));
console.log('YEARS', new Set(one.map((x) => String(x.hits[0].LCPMT_YMD).slice(0, 4))).size);
for (const x of one.filter((_, i) => i % 5 === 0).slice(0, 45)) console.log('EX', `${x.name} → ${x.hits[0].BPLC_NM} (${x.how}) ${x.hits[0].LCPMT_YMD} ${x.r.name_ko}`);
for (const x of res.filter((y) => y.hits.length > 1 && y.how !== '폐업만').slice(0, 25)) console.log('MULTI', x.name, x.r.name_ko, x.how, x.hits.slice(0, 4).map((h) => `${h.BPLC_NM}/${String(h.LCPMT_YMD).slice(0, 4)}`).join(', '));
