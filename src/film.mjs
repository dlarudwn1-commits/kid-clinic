// AI가 말한 영화 이름을 위키데이터의 영화와 맞춘다.
export const plain = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** "와호장룡 (Crouching Tiger, Hidden Dragon, 2000)" → 제목들과 개봉 연도 */
export function parseName(name) {
  const text = String(name).replace(/[〈〉《》<>「」『』"\\]/g, ' ').replace(/\s+/g, ' ').trim();
  const inner = [...text.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const base = text.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const year = Number(inner.join(' ').match(/\b(19|20)\d\d/)?.[0]) || null;
  const titles = [base];
  for (const p of inner) {
    const t = p.replace(/,?\s*(19|20)\d\d년?.*$/, '').trim();
    // "미국 영화", "김현지 감독" 같은 풀이는 제목이 아니다
    if (t.length > 1 && !/(영화|감독|애니메이션|시리즈|다큐|시즌|배우|드라마)/.test(t)) titles.push(t);
  }
  return { titles: [...new Set(titles)].filter((t) => plain(t).length > 0), year };
}

export const COUNTRY = { 'content-film-korean': ['대한민국'], 'content-film-japanese': ['일본'], 'content-film-chinese': ['중화인민공화국', '홍콩', '중화민국', '영국령 홍콩'] };

/**
 * 같은 제목의 영화가 여럿이면 연도, 나라, 알려진 정도로 하나를 정한다. 정할 수 없으면 쓰지 않는다.
 * @param candidates [{qid, year, countries, links, minutes}]
 */
export function choose(candidates, { year = null, countries = null } = {}) {
  let list = candidates;
  if (year) {
    list = list.filter((c) => c.year && Math.abs(c.year - year) <= 1);
    if (list.length > 1 && list.some((c) => c.year === year)) list = list.filter((c) => c.year === year);
  }
  if (countries && list.length > 1) {
    const same = list.filter((c) => c.countries.some((x) => countries.includes(x)));
    if (same.length) list = same;
  }
  if (list.length < 2) return list[0] ?? null;
  const [a, b] = [...list].sort((x, y) => y.links - x.links);
  return a.links >= 5 && a.links >= b.links * 3 ? a : null;
}

/** 판본마다 길이가 다르면 짧은 쪽에서 10% 안의 가장 긴 것을 쓰고, 그보다 긴 확장판은 따로 적는다 */
export function runtime(minutes) {
  const ok = minutes.map(Math.round).filter((m) => m >= 40 && m <= 400).sort((a, b) => a - b);
  if (!ok.length) return null;
  const min = ok.filter((m) => m <= ok[0] * 1.1).at(-1);
  const long = ok.at(-1) > min ? ok.at(-1) : null;
  return { min, ...(long && { long }) };
}
