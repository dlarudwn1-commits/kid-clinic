import { lookup } from 'node:dns/promises';
const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, '');
console.log('P', process.env.N, JSON.stringify(await lookup('apis.data.go.kr', { all: true }).catch((e) => e.code)));
for (const [svc, p] of [['bakeries', { 'cond[CLSBIZ_YMD::LIKE]': '2026-11' }], ['rest_cafes', { 'cond[CLSBIZ_YMD::LIKE]': '2026-11' }], ['general_restaurants', { 'cond[CLSBIZ_YMD::LIKE]': '2026-11' }]]) for (let i = 0; i < 2; i += 1) {
  const t = Date.now(); try { const r = await fetch(`https://apis.data.go.kr/1741000/${svc}/info?${new URLSearchParams({ serviceKey: key, pageNo: 1 + i, numOfRows: 100, returnType: 'json', ...p })}`, { signal: AbortSignal.timeout(40000) }); const x = await r.text(); console.log('P', process.env.N, svc, r.status, x.length, x.match(/"totalCount":\d+/)?.[0] ?? x.replace(key, '').slice(0, 150), Date.now() - t); } catch (e) { console.log('P', process.env.N, svc, 'ERR', e.message.replace(key, ''), e.cause?.code, Date.now() - t); } }
