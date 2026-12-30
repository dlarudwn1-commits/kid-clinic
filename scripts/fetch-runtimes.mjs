// 위키데이터(CC0)에서 영화의 상영 시간, 개봉 연도, 나라를 찾는다.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { parseName, plain, choose, runtime, COUNTRY } from '../src/film.mjs';

const UA = { 'User-Agent': 'ending-time-build/1.0', Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(url, body) {
  for (let i = 1; ; i += 1) {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...UA, ...(body && { 'Content-Type': 'application/x-www-form-urlencoded' }) }, body, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (i === 4) throw new Error(`위키데이터 ${r?.status ?? '연결 실패'}`);
    await sleep(Math.min(Number(r?.headers.get('retry-after')) || i * 5, 60) * 1000);
  }
}
const sparql = async (q) => (await ask('https://query.wikidata.org/sparql', new URLSearchParams({ query: q, format: 'json' }).toString())).results.bindings;
const chunks = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
const idOf = (u) => u.split('/').pop();

const latest = (await readdir('data/genrank')).filter((f) => /^\d{4}-/.test(f)).sort().at(-1);
const { week, questions } = JSON.parse(await readFile(`data/genrank/${latest}`, 'utf8'));
const names = new Map();
for (const q of questions) for (const n of q.names) {
  const cur = names.get(n.slug) ?? { slug: n.slug, name: n.name, countries: new Set(), ...parseName(n.name) };
  (COUNTRY[q.category] ?? []).forEach((c) => cur.countries.add(c));
  names.set(n.slug, cur);
}

// 1. 제목 그대로 찾기
const ids = new Map([...names.keys()].map((k) => [k, new Set()]));
const byTitle = new Map();
for (const n of names.values()) for (const t of n.titles) byTitle.set(t, [...(byTitle.get(t) ?? []), n.slug]);
for (const part of chunks([...byTitle.keys()], 60)) {
  const values = part.flatMap((t) => [`"${t}"@ko`, `"${t}"@en`]).join(' ');
  for (const b of await sparql(`SELECT DISTINCT ?l ?f WHERE { VALUES ?l { ${values} } ?f rdfs:label|skos:altLabel ?l . ?f wdt:P2047 [] . }`)) for (const s of byTitle.get(b.l.value) ?? []) ids.get(s).add(idOf(b.f.value));
  await sleep(500);
}
// 2. 띄어쓰기나 기호가 달라 못 찾은 이름은 검색으로 찾고, 기호를 뺀 제목이 같은 것만 받는다
const lost = [...names.values()].filter((n) => !ids.get(n.slug).size);
let next = 0;
await Promise.all([1, 2, 3].map(async () => {
  while (next < lost.length) {
    const n = lost[next++];
    for (const t of n.titles) {
      const r = await ask(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbsearchentities', search: t, language: /[가-힣]/.test(t) ? 'ko' : 'en', uselang: 'ko', type: 'item', limit: '10', format: 'json' })}`);
      for (const h of r.search ?? []) if ([h.label, h.match?.text, ...(h.aliases ?? [])].some((x) => plain(x) === plain(t))) ids.get(n.slug).add(h.id);
    }
  }
}));
// 3. 영화인 것만 남기고 길이·연도·나라를 읽는다
const info = new Map();
for (const part of chunks([...new Set([...ids.values()].flatMap((s) => [...s]))], 80)) {
  const rows = await sparql(`SELECT ?f ?amount ?unit ?date ?country ?ko ?links ?wiki ?rating ?genre WHERE {
    VALUES ?f { ${part.map((i) => `wd:${i}`).join(' ')} }
    FILTER EXISTS { ?f wdt:P31/wdt:P279* wd:Q11424 }
    ?f p:P2047/psv:P2047 [ wikibase:quantityAmount ?amount ; wikibase:quantityUnit ?unit ] ; wikibase:sitelinks ?links .
    OPTIONAL { ?f wdt:P577 ?date } OPTIONAL { ?f wdt:P495/rdfs:label ?country FILTER(LANG(?country)="ko") }
    OPTIONAL { ?f rdfs:label ?ko FILTER(LANG(?ko)="ko") } OPTIONAL { ?wiki schema:about ?f ; schema:isPartOf <https://ko.wikipedia.org/> }
    OPTIONAL { ?f wdt:P3818/rdfs:label ?rating FILTER(LANG(?rating)="en") } }`);
  for (const b of rows) {
    const id = idOf(b.f.value);
    const cur = info.get(id) ?? { qid: id, minutes: new Set(), years: new Set(), countries: new Set(), links: Number(b.links.value), ko: b.ko?.value, wiki: b.wiki?.value, rating: b.rating?.value };
    const k = { Q7727: 1, Q11574: 1 / 60, Q25235: 60 }[idOf(b.unit.value)];
    if (k) cur.minutes.add(Number(b.amount.value) * k);
    if (b.date) cur.years.add(Number(b.date.value.slice(0, 4)));
    if (b.country) cur.countries.add(b.country.value);
    info.set(id, cur);
  }
  await sleep(500);
}
const films = []; const missed = [];
for (const n of names.values()) {
  const cands = [...ids.get(n.slug)].map((i) => info.get(i)).filter(Boolean).map((c) => ({ ...c, year: c.years.size ? Math.min(...c.years) : null, countries: [...c.countries], time: runtime([...c.minutes]) })).filter((c) => c.time);
  const c = choose(cands, { year: n.year, countries: n.countries.size ? [...n.countries] : null });
  if (!c) { missed.push({ name: n.name, why: cands.length ? '같은 제목 여럿' : ids.get(n.slug).size ? '영화 아님 또는 길이 없음' : '못 찾음' }); continue; }
  films.push({ slug: n.slug, name: n.name, title: c.ko && /[가-힣]/.test(c.ko) ? c.ko : n.titles[0], year: c.year, min: c.time.min, ...(c.time.cuts && { cuts: true }), countries: c.countries, rating: c.rating, wiki: c.wiki, qid: c.qid });
}
if (films.length < 50) throw new Error(`찾은 영화가 ${films.length}편뿐입니다. 저장된 자료를 그대로 둡니다.`);
films.sort((a, b) => a.slug.localeCompare(b.slug));
await writeFile('data/films.json', `${JSON.stringify({ week, checkedAt: new Date().toISOString().slice(0, 10), source: 'Wikidata (CC0)', asked: names.size, films, missed }, null, 1)}\n`);
console.log(`이름 ${names.size}개 중 상영 시간을 찾은 영화 ${films.length}편`);
