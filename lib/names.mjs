// AI가 말한 가게 이름과 신고된 이름을 견주기 위한 다듬기
import { placeWords } from './regions.mjs';
export const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').replace(/주식회사|㈜/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export const bare = (s) => String(s).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

/** "마방집 하남본점" → 신고 이름으로 있을 수 있는 꼴들 */
export function forms(name, region) {
  const base = bare(name); const out = new Set([base]);
  const m = base.match(/^(.+?)\s+\S*(본점|직영점|점|본관|별관)$/); if (m) out.add(m[1]);
  for (const w of placeWords(region)) for (const c of [...out]) {
    if (c.startsWith(`${w} `)) out.add(c.slice(w.length).trim());
    if (c.endsWith(` ${w}`)) out.add(c.slice(0, -w.length).trim());
  }
  return [...new Set([...out].map(norm))].filter((x) => x.length >= 2);
}
