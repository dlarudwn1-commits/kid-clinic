// 행정안전부 인허가 조회 서비스 읽기와, 폐업 신고를 AI가 말한 이름과 맞추기
import { norm, forms } from './names.mjs';
import { ancestry, inRegion } from './regions.mjs';
export const SERVICES = ['general_restaurants', 'rest_cafes', 'bakeries'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 서버가 연달아 끊기면 쉬었다 잇고, 그래도 안 되면 멈춘다 */
export function createRegistry(key, { fetchImpl = fetch, wait = sleep, rests = 6, deadline = Infinity } = {}) {
  if (!key) throw new Error('DATA_GO_KR_KEY가 없습니다.');
  let row = 0; let rested = 0;
  return async function ask(service, params) {
    for (;;) {
      for (let i = 1; i <= 4; i += 1) {
        if (Date.now() > deadline) throw new Error('정한 시간이 지났습니다.');
        try {
          const res = await fetchImpl(`https://apis.data.go.kr/1741000/${service}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', ...params })}`, { signal: AbortSignal.timeout(40_000) });
          const body = JSON.parse(await res.text()).response?.body;
          if (body) { row = 0; return { total: Number(body.totalCount), rows: [body.items?.item ?? []].flat() }; }
        } catch { /* 주소에 키가 들어 있어 오류 글을 남기지 않는다 */ }
        await wait(1500 * i);
      }
      row += 1; if (row < 3) continue;
      if (rested >= rests) throw new Error('인허가 서버에 연결되지 않습니다.');
      rested += 1; row = 0; await wait(150_000);
    }
  };
}
export const slim = (service, x) => [service, x.BPLC_NM, x.ROAD_NM_ADDR || '', x.LOTNO_ADDR || '', x.LCPMT_YMD, x.CLSBIZ_YMD, x.MNG_NO];

/** 폐업 신고 줄들에서 AI가 말한 가게와 지역·이름이 같은 것 */
export function matcher(ai) {
  const byId = new Map(ai.regions.map((r) => [r.id, r])); const index = new Map();
  for (const q of ai.questions) { const region = byId.get(q.region); const chain = ancestry(region, byId); for (const n of q.names) for (const f of forms(n.name, region)) index.set(f, [...(index.get(f) ?? []), { name: n.name, slug: n.slug, region: q.region, chain }]); }
  return (rows) => rows.flatMap((r) => (index.get(norm(r[1])) ?? []).filter((p) => inRegion(r[2] || r[3], p.chain)).map(({ chain, ...p }) => ({ ...p, service: r[0], reg: r[1], addr: r[2] || r[3], road: roadOf(r[2]), from: r[4], shut: r[5], id: r[6] })));
}
export const roadOf = (addr) => addr.match(/\S+(?:로|길)\S* (?:지하 ?)?\d+(?:-\d+)?/)?.[0] ?? null;

/** 같은 이름으로 영업 중인 곳과 그 자리의 새 신고를 찾는다 */
export async function confirm(c, ai, ask) {
  const byId = new Map(ai.regions.map((r) => [r.id, r])); const region = byId.get(c.region); const chain = ancestry(region, byId);
  const wants = forms(c.name, region); const raw = c.reg.replace(/\([^)]*\)/g, ' ').trim(); const first = raw.split(' ')[0].length >= 2 ? raw.split(' ')[0] : raw; const sido = c.addr.split(' ')[0].slice(0, 2);
  const same = new Map(); const spot = new Map(); const open = { 'cond[SALS_STTS_CD::EQ]': '01' };
  for (const s of SERVICES) {
    let a = await ask(s, { ...open, 'cond[BPLC_NM::LIKE]': first, 'cond[ROAD_NM_ADDR::LIKE]': sido });
    if (a.total > 100) a = { rows: [...a.rows, ...(await ask(s, { ...open, 'cond[BPLC_NM::LIKE]': raw, 'cond[ROAD_NM_ADDR::LIKE]': sido })).rows] };
    for (const y of a.rows) same.set(y.MNG_NO, y);
    if (c.road) for (const y of (await ask(s, { ...open, 'cond[ROAD_NM_ADDR::LIKE]': c.road })).rows) if (String(y.ROAD_NM_ADDR).startsWith(sido) && new RegExp(`${c.road}(?:,| |$)`).test(y.ROAD_NM_ADDR)) spot.set(y.MNG_NO, y);
  }
  const alive = [...same.values()].filter((y) => inRegion(y.ROAD_NM_ADDR || y.LOTNO_ADDR || '', chain) && wants.some((w) => { const b = norm(y.BPLC_NM); return b === w || (w.length >= 3 && b.includes(w)) || (b.length >= 3 && w.includes(b)); }));
  const brief = (y) => [y.BPLC_NM, y.LCPMT_YMD, y.ROAD_NM_ADDR];
  return { ...c, failed: false, alive: alive.map(brief).slice(0, 5), spot: [...spot.values()].map(brief).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 15) };
}
