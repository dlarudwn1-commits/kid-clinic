// 소아과와 동물병원 분야의 공개 지역에서 AI가 답한 이름을 받는다.
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createClient, summarizeResults } from '../src/genrank.mjs';

const LEAVES = { kid: 'services-health-pediatrics', pet: 'services-pets-vets' };
const kst = new Date(Date.now() + 9 * 3600e3);
kst.setUTCDate(kst.getUTCDate() - kst.getUTCDay());
const thisWeek = kst.toISOString().slice(0, 10);
if (!process.argv.includes('--again') && existsSync(`data/genrank/${thisWeek}.json`)) { console.log(`${thisWeek} 자료가 이미 있습니다.`); process.exit(0); }

const get = createClient(process.env.GENRANK_API_KEY);
const { regions } = await get('/regions');
const { models } = await get('/models');
const out = { source: 'GenRank.com', fetchedAt: new Date().toISOString(), models: Object.fromEntries(models.map((m) => [m.model_id, m.name])), kid: [], pet: [] };
for (const [kind, leaf] of Object.entries(LEAVES)) {
  for (const r of regions.filter((x) => x.leaves.some((l) => l.key === leaf && l.published))) {
    const s = summarizeResults(await get(`/questions/${leaf}--${r.slug}/results`));
    if (s.names.length) out[kind].push({ slug: r.slug, ...s });
  }
}
// 한 곳이라도 실패하면 위에서 멈추므로 반쪽 자료가 저장되지 않는다.
const week = [...out.kid, ...out.pet].map((r) => r.week).sort().at(-1);
if (!week) throw new Error('받은 이름이 없습니다. 저장된 자료를 그대로 둡니다.');
await mkdir('data/genrank', { recursive: true });
await writeFile('data/regions.json', `${JSON.stringify(regions.map(({ id, slug, level, parent_id, name_ko, aliases }) => ({ id, slug, level, parent_id, name_ko, aliases })))}\n`);
await writeFile(`data/genrank/${week}.json`, `${JSON.stringify({ week, ...out }, null, 1)}\n`);
console.log(`${week}: 소아과 ${out.kid.length}곳, 동물병원 ${out.pet.length}곳 저장`);
