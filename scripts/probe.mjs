import { createClient } from '../src/genrank.mjs';
const get = createClient(process.env.GENRANK_API_KEY);
const { regions } = await get('/regions');
const { categories } = await get('/categories');
const flat = []; const walk = (c) => { flat.push(c); (c.children ?? []).forEach(walk); }; categories.forEach(walk);
const want = flat.filter((c) => /한식당|중식당|일식당|양식당|카페 및 베이커리|일반의약품|한국 영화$|할리우드/.test(c.name ?? c.name_ko ?? ''));
for (const c of want) {
  const rs = regions.filter((x) => x.leaves.some((l) => l.key === c.key && l.published));
  console.log('CAT', c.key, c.name ?? c.name_ko, '지역', rs.length, rs.map((r) => r.name_ko).join(' '));
  const slugs = rs.length ? rs.slice(0, 40).filter((_, i) => i % 13 === 0).map((r) => `${c.key}--${r.slug}`) : ((await get(`/categories/${c.key}/questions`)).questions ?? []).slice(0, 12).map((q) => q.slug ?? q.question?.slug);
  for (const s of slugs) {
    const a = await get(`/questions/${s}/results`).catch((e) => (console.log('ERR', e.message), null)); if (!a) continue;
    const ok = a.responses.filter((x) => x.status === 'ok'); const n = new Map(); let old = 0; let year = 0; let same = 0; let min = 0;
    for (const x of ok) { const t = x.response_text ?? ''; if (/노포|오래된|전통 있는|년 전통|년째/.test(t)) old += 1; if (/(19|20)\d\d년(부터|에 (문|개업|시작|창업))/.test(t)) year += 1; if (/아세트아미노펜|이부프로펜/.test(t)) same += 1; if (/\d+\s*분|러닝타임/.test(t)) min += 1; for (const e of x.entities ?? []) n.set(e.name, (n.get(e.name) ?? 0) + 1); }
    console.log('Q', a.question.text, '|', ok.length, `노포${old} 연도${year} 성분${same} 분${min}`, '|', [...n].sort((x, y) => y[1] - x[1]).slice(0, 16).map(([m, v]) => `${m}:${v}`).join(', '));
  }
}
