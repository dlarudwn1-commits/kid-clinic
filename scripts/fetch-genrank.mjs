// 영화 분야 질문마다 AI가 말한 이름을 받는다. 답변 원문은 저장하지 않는다.
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createClient, summarizeResults } from '../src/genrank.mjs';

const kst = new Date(Date.now() + 9 * 3600e3);
kst.setUTCDate(kst.getUTCDate() - kst.getUTCDay());
const thisWeek = kst.toISOString().slice(0, 10);
if (!process.argv.includes('--again') && existsSync(`data/genrank/${thisWeek}.json`)) { console.log(`${thisWeek} 자료가 이미 있습니다.`); process.exit(0); }

const get = createClient(process.env.GENRANK_API_KEY);
const { categories } = await get('/categories');
const flat = [];
const walk = (c) => { flat.push(c); (c.children ?? []).forEach(walk); };
categories.forEach(walk);

const questions = new Map();
for (const c of flat.filter((x) => /^content-film/.test(x.key))) {
  const { questions: list = [] } = await get(`/categories/${c.key}/questions`);
  for (const q of list) {
    const slug = q.slug ?? q.question?.slug;
    // 같은 질문이 큰 분야와 작은 분야에 함께 나온다. 더 자세한 분야를 남긴다.
    if (!questions.has(slug) || c.key !== 'content-film') questions.set(slug, { slug, category: c.key, categoryName: c.name ?? c.name_ko });
  }
}
const out = [];
for (const q of questions.values()) {
  const { by, question, ...s } = summarizeResults(await get(`/questions/${q.slug}/results`));
  if (s.names.length) out.push({ ...q, text: question, ...s });
}
const week = out.map((q) => q.week).sort().at(-1);
if (!week) throw new Error('받은 이름이 없습니다. 저장된 자료를 그대로 둡니다.');
await mkdir('data/genrank', { recursive: true });
await writeFile(`data/genrank/${week}.json`, `${JSON.stringify({ week, source: 'GenRank.com', fetchedAt: new Date().toISOString(), questions: out }, null, 1)}\n`);
console.log(`${week}: 질문 ${out.length}개, 이름 ${new Set(out.flatMap((q) => q.names.map((n) => n.slug))).size}개`);
