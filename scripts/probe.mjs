import { createClient } from '../src/genrank.mjs';
const get = createClient(process.env.GENRANK_API_KEY);
const { categories } = await get('/categories');
const flat = []; const walk = (c) => { flat.push(c); (c.children ?? []).forEach(walk); }; categories.forEach(walk);
const want = flat.filter((c) => /탄산음료|에너지 및 스포츠|스낵|초콜릿|라면|시리얼|아이스크림|유제품|이유식|커피$|빵/.test(c.name ?? c.name_ko ?? '')).filter((c) => /^products/.test(c.key));
console.log('CAT', want.map((c) => c.key).join(' '));
for (const c of want) {
  let qs = [];
  try { const r = await get(`/categories/${c.key}/questions`); qs = r.questions ?? r.data ?? []; } catch (e) { console.log('ERR', c.key, e.message); continue; }
  console.log('QS', c.key, qs.length, qs.slice(0, 14).map((q) => q.text ?? q.question?.text).join(' / '));
  for (const q of qs.slice(0, 2)) {
    const slug = q.slug ?? q.question?.slug;
    const r = await get(`/questions/${slug}/results`).catch((e) => (console.log('ERR', slug, e.message), null));
    if (!r) continue;
    const n = new Map(); let sugar = 0; let gram = 0;
    for (const a of r.responses.filter((x) => x.status === 'ok')) { if (/당류|설탕|당 함량|저당|무설탕|제로/.test(a.response_text ?? '')) sugar += 1; if (/당류?\s*[:은는이가]?\s*(약\s*)?\d+(\.\d+)?\s*g/.test(a.response_text ?? '')) gram += 1; for (const e of a.entities ?? []) n.set(e.name, (n.get(e.name) ?? 0) + 1); }
    console.log('Q', r.question.text, '| 답', r.responses.length, '당 언급', sugar, '그램까지', gram, '|', [...n].sort((x, y) => y[1] - x[1]).slice(0, 28).map(([k, v]) => `${k}:${v}`).join(', '));
  }
}
