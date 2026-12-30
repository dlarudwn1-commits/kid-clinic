import { createClient } from '../src/genrank.mjs';
import { inRegion, ancestry, placeWords } from '../src/regions.mjs';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, '');
const api = async (svc, params) => {
  const url = `https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', ...params })}`;
  for (let i = 0; i < 3; i += 1) { try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); return { status: r.status, text: await r.text() }; } catch (e) { if (i === 2) return { status: 0, text: e.message.replace(key, '') }; await new Promise((s) => setTimeout(s, 1500)); } }
};
const items = (t) => { try { return [JSON.parse(t).response?.body?.items?.item ?? []].flat(); } catch { return []; } };
for (const svc of ['general_restaurants', 'rest_cafes']) {
  const a = await api(svc, { numOfRows: 1, 'cond[SALS_STTS_CD::EQ]': '01' });
  console.log('API', svc, a.status, a.text.replace(key, '').slice(0, 260).replace(/\s+/g, ' '));
  const it = items(a.text)[0]; if (it) console.log('FIELD', svc, Object.keys(it).join(','), '| 인허가일', it.LCPMT_YMD);
}
