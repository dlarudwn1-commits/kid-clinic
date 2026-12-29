// 소아청소년과 병·의원과 달빛어린이병원(국립중앙의료원), 영업 중인 동물병원(행정안전부)을 받는다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import proj4 from 'proj4';
import { parseItems, kidRow, petRow } from '../src/public.mjs';
import { diffRows, keepRecent } from '../src/changes.mjs';

const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, ''); // 붙여 넣을 때 섞인 빈칸과 줄바꿈을 뺀다
if (!key) throw new Error('DATA_GO_KR_KEY가 없습니다.');
const serviceKey = /%[0-9A-Fa-f]{2}/.test(key) ? decodeURIComponent(key) : key;
console.log(`인증키 모양: ${serviceKey.length}자, 끝이 '=='인지 ${serviceKey.endsWith('==')}, 16진수뿐인지 ${/^[0-9a-f]+$/i.test(serviceKey)}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path, params) {
  const url = `https://apis.data.go.kr/${path}?${new URLSearchParams({ serviceKey, ...params })}`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      const text = await res.text();
      if (!res.ok && res.status >= 500) throw new Error(`${res.status}`);
      return text;
    } catch (e) {
      // 주소에 열쇠가 들어 있으므로 오류에 주소를 적지 않는다.
      if (attempt >= 4) throw new Error(`${path} 받기 실패: ${e.message}`);
      await sleep(attempt * 3000);
    }
  }
}

async function hospitals(op, params = {}) {
  const out = [];
  for (let page = 1; ; page += 1) {
    const { items, total } = parseItems(await call(`B552657/HsptlAsembySearchService/${op}`, { ...params, pageNo: page, numOfRows: 1000 }));
    out.push(...items);
    if (!items.length || out.length >= total) return out;
  }
}

async function vets() {
  const out = [];
  for (let page = 1; ; page += 1) {
    const text = await call('1741000/animal_hospitals/info', { pageNo: page, numOfRows: 100, returnType: 'json', 'cond[SALS_STTS_CD::EQ]': '01' });
    if (text.trimStart().startsWith('<')) parseItems(text);
    const body = JSON.parse(text).response?.body;
    const items = [body?.items?.item ?? []].flat();
    if (page === 1) console.log('동물병원 항목:', Object.keys(items[0] ?? {}).join(', '));
    out.push(...items);
    if (!items.length || out.length >= Number(body.totalCount)) return out;
  }
}

const TM = '+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43';
const toWgs = (p) => proj4(TM, 'WGS84', p);

const lines = (rows) => `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`;
const byId = (rows) => [...new Map(rows.map((r) => [r[0], r])).values()].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
const enough = (rows, name) => { if (rows.length < 1000) throw new Error(`${name} 자료가 너무 적습니다(${rows.length}곳). 저장된 자료를 그대로 둡니다.`); };
await mkdir('data/public', { recursive: true });

// 두 자료를 따로 저장해, 한쪽이 실패해도 다른 쪽은 새것으로 바꾼다.
const jobs = {
  소아과: async () => {
    const [kids, moon] = [await hospitals('getHsptlMdcncListInfoInqire', { QD: 'D002' }), await hospitals('getBabyListInfoInqire')];
    const [kidRows, moonRows] = [kids.map(kidRow).filter(Boolean), moon.map(kidRow).filter(Boolean)];
    console.log(`소아청소년과 ${kids.length}곳 중 ${kidRows.length}, 달빛어린이병원 ${moon.length}곳 중 ${moonRows.length}`);
    enough(kidRows, '소아과');
    const next = byId([...moonRows, ...kidRows]);
    const read = (f) => readFile(`data/public/${f}.json`, 'utf8').then(JSON.parse, () => []);
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const found = diffRows(await read('kid'), next, today);
    console.log(`진료 시간이나 번호가 바뀐 곳 ${found.length}곳`);
    await writeFile('data/public/changes.json', lines([...keepRecent(await read('changes'), today), ...found]));
    await writeFile('data/public/kid.json', lines(next));
    await writeFile('data/public/meta.json', `${JSON.stringify({ fetchedAt: new Date().toISOString(), moon: moonRows.map((r) => r[0]).sort() })}\n`);
  },
  동물병원: async () => {
    const pets = await vets();
    const petRows = pets.map((x) => petRow(x, toWgs)).filter(Boolean);
    console.log(`동물병원 ${pets.length}곳 중 ${petRows.length}`);
    enough(petRows, '동물병원');
    await writeFile('data/public/pet.json', lines(byId(petRows)));
  },
};
for (const [name, job] of Object.entries(jobs)) {
  try { await job(); } catch (e) { console.error(`${name} 받기 실패: ${e.message}`); process.exitCode = 1; }
}
