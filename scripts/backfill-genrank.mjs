// 지난 주의 소아과 답에 나온 이름을 한 번만 받아 둔다. AI의 답이 얼마나 바뀌는지 세는 데 쓴다.
// 사용: node scripts/backfill-genrank.mjs 2026-12-20,2026-12-06
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createClient, summarizeResults } from '../src/genrank.mjs';

const weeks = (process.argv[2] ?? '').split(',').filter((w) => /^\d{4}-\d\d-\d\d$/.test(w));
const get = createClient(process.env.GENRANK_API_KEY);
const latest = (await readdir('data/genrank')).filter((f) => f.endsWith('.json')).sort().at(-1);
const { kid } = JSON.parse(await readFile(`data/genrank/${latest}`, 'utf8'));
await mkdir('data/genrank/past', { recursive: true });
for (const week of weeks) {
  const file = `data/genrank/past/${week}.json`;
  if (existsSync(file)) { console.log(`${week} 이미 있음`); continue; }
  const out = [];
  for (const { slug } of kid) {
    const s = await get(`/questions/services-health-pediatrics--${slug}/results`, { week }).then(summarizeResults, (e) => { if (/ 404 /.test(e.message)) return null; throw e; });
    if (s?.by.length && s.week === week) out.push({ slug, by: s.by });
  }
  await writeFile(file, `${JSON.stringify({ source: 'GenRank.com', week, kid: out })}\n`);
  console.log(`${week}: ${out.length}곳 저장`);
}
