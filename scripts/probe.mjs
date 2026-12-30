import { createClient } from '../src/genrank.mjs';
const get = createClient(process.env.GENRANK_API_KEY);
const { categories } = await get('/categories');
const flat = []; const walk = (c) => { flat.push(c); (c.children ?? []).forEach(walk); }; categories.forEach(walk);
const nm = (c) => c.name ?? c.name_ko ?? '';
const want = flat.filter((c) => /영화|드라마|애니|다큐|시리즈/.test(nm(c)) && !(c.children ?? []).length);
console.log('CAT', want.map((c) => `${c.key}=${nm(c)}`).join(' / '));
const all = [];
for (const c of want.filter((x) => /영화|애니|다큐/.test(nm(x))).slice(0, 8)) {
  const r = await get(`/categories/${c.key}/questions`).catch((e) => (console.log('ERR', c.key, e.message), null));
  const qs = r?.questions ?? []; console.log('QS', c.key, nm(c), qs.length, '|', qs.slice(0, 12).map((q) => q.text ?? q.question?.text).join(' / '));
  const n = Math.min(3, qs.length); for (let i = 0; i < n; i += 1) all.push({ c, q: qs[Math.floor((i + 0.5) * qs.length / n)] });
}
const films = [];
for (const { c, q } of all) {
  const a = await get(`/questions/${q.slug ?? q.question?.slug}/results`).catch((e) => (console.log('ERR', e.message), null)); if (!a) continue;
  const m = new Map(); for (const x of a.responses.filter((y) => y.status === 'ok')) for (const e of new Map((x.entities ?? []).map((y) => [y.id, y])).values()) m.set(e.id, { name: e.name, n: (m.get(e.id)?.n ?? 0) + 1 });
  for (const e of m.values()) films.push({ cat: nm(c), q: a.question.text, ...e });
}
const clean = (s) => s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const labels = [...new Set(films.map((f) => clean(f.name)))].filter((x) => !/["\\]/.test(x));
const found = new Map(); let bad = 0;
const chunk = Array.from({ length: Math.ceil(labels.length / 40) }, (_, i) => labels.slice(i * 40, i * 40 + 40));
for (const c of chunk) {
  const q = `SELECT ?l ?f ?d ?y WHERE { VALUES ?l { ${c.map((x) => `"${x}"@ko`).join(' ')} } { ?f rdfs:label ?l } UNION { ?f skos:altLabel ?l } ?f wdt:P2047 ?d . OPTIONAL { ?f wdt:P577 ?dt . BIND(YEAR(?dt) AS ?y) } }`;
  const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'runtime-check/1.0' }, signal: AbortSignal.timeout(40000) }).catch(() => null);
  if (!r?.ok) { bad += 1; console.log('WD', r?.status); continue; }
  for (const b of (await r.json()).results.bindings) { const k = b.l.value; const s = found.get(k) ?? new Map(); s.set(b.f.value, [Number(b.d.value), b.y?.value]); found.set(k, s); }
  await new Promise((s) => setTimeout(s, 1000));
}
const stat = (l) => { const o = { 전체: l.length, 하나: 0, 여럿: 0, 없음: 0 }; for (const f of l) { const s = found.get(clean(f.name)); if (!s) o.없음 += 1; else if (s.size === 1) o.하나 += 1; else o.여럿 += 1; } return JSON.stringify(o); };
const g = new Map(); for (const f of films) g.set(`${f.cat} :: ${f.q}`, [...(g.get(`${f.cat} :: ${f.q}`) ?? []), f]);
for (const [k, l] of g) console.log('Q', k, stat(l), '|', l.slice(0, 9).map((f) => { const s = found.get(clean(f.name)); return `${f.name}=${s ? [...s.values()].map((v) => v[0]).slice(0, 3).join('/') : '-'}`; }).join(', '));
console.log('ALL', stat(films), '서로 다른 제목', labels.length, '위키데이터 실패', bad);
const mins = [...found.values()].filter((s) => s.size === 1).map((s) => [...s.values()][0][0]); const h = {}; for (const x of mins) { const k = `${Math.floor(x / 30) * 30}분대`; h[k] = (h[k] ?? 0) + 1; } console.log('MIN', JSON.stringify(h));
