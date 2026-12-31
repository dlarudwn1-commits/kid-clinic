import { readFile } from 'node:fs/promises';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, '');
const d = JSON.parse(await readFile('data/shut.json', 'utf8'));
await Promise.all(d.flatMap((x) => ['general_restaurants', 'rest_cafes'].map(async (svc) => {
  const road = x.addr.match(/\S+(로|길)\S* \d+(-\d+)?/)?.[0]; const si = x.addr.split(' ')[0].slice(0, 2);
  for (let i = 0; i < 4; i += 1) { try { const t = Date.now();
    const r = await fetch(`https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1, numOfRows: 100, returnType: 'json', 'cond[ROAD_NM_ADDR::LIKE]': `${road}` })}`, { signal: AbortSignal.timeout(40000) });
    const b = JSON.parse(await r.text()).response?.body; if (!b) continue;
    const l = [b.items?.item ?? []].flat().filter((y) => y.ROAD_NM_ADDR.startsWith(si) && new RegExp(`${road.replace(/[-]/g, '\\-')}(,| |$)`).test(y.ROAD_NM_ADDR)).sort((a, c) => c.LCPMT_YMD.localeCompare(a.LCPMT_YMD));
    console.log('자리', x.name, svc, road, Date.now() - t, 'ms', l.slice(0, 7).map((y) => `${y.BPLC_NM}/${y.LCPMT_YMD}~${y.CLSBIZ_YMD}/${y.SALS_STTS_NM}/${y.ROAD_NM_ADDR.split(',')[1] ?? ''}`).join(' | ')); return;
  } catch (e) { if (i === 3) console.log('자리', x.name, svc, '실패'); } }
})));
