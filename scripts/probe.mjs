import { createClient } from '../src/genrank.mjs';
const get = createClient(process.env.GENRANK_API_KEY);
const { categories } = await get('/categories');
const flat = []; const walk = (c) => { flat.push(c); (c.children ?? []).forEach(walk); }; categories.forEach(walk);
const want = flat.filter((c) => /식물|정원 및 원예|꽃집/.test(c.name ?? c.name_ko ?? ''));
console.log('CAT', want.map((c) => `${c.key}=${c.name ?? c.name_ko}`).join(' '));
for (const c of want.slice(0, 3)) {
  const r = await get(`/categories/${c.key}/questions`).catch((e) => (console.log('ERR', c.key, e.message), null));
  const qs = r?.questions ?? []; console.log('QS', c.key, qs.length, qs.map((q) => q.text ?? q.question?.text).join(' / '));
  for (const q of qs.slice(0, 16)) {
    const a = await get(`/questions/${q.slug ?? q.question?.slug}/results`).catch((e) => (console.log('ERR', e.message), null)); if (!a) continue;
    const n = new Map(); const k = { 빛: 0, 방향: 0, 룩스: 0, 독성: 0, 물주기: 0 };
    const ok = a.responses.filter((x) => x.status === 'ok');
    for (const x of ok) { const t = x.response_text ?? ''; if (/햇빛|빛|광|그늘/.test(t)) k.빛 += 1; if (/남향|동향|서향|북향/.test(t)) k.방향 += 1; if (/룩스|lux/i.test(t)) k.룩스 += 1; if (/독성|고양이|반려/.test(t)) k.독성 += 1; if (/물을|물주기|물 주기/.test(t)) k.물주기 += 1; for (const e of x.entities ?? []) n.set(e.name, (n.get(e.name) ?? 0) + 1); }
    console.log('Q', a.question.text, '|', ok.length, JSON.stringify(k), '|', [...n].sort((x, y) => y[1] - x[1]).slice(0, 22).map(([m, v]) => `${m}:${v}`).join(', '));
  }
}
