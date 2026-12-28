// AI가 말한 병원 이름을 공공자료의 병원 이름과 맞춘다.
const plain = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export const isAllDay = (name) => /24\s*시|365\s*일?\s*24|24\s*hour/i.test(String(name));

const KIND = {
  kid: /(소아청소년과|소아과|소아청소년|의원|병원)$/,
  pet: /(동물메디컬센터|동물메디컬|동물의료센터|동물의료원|동물종합병원|동물병원|동물의원|의료센터|메디컬센터|병원)$/,
};

/** 비교용 이름: 띄어쓰기·기호와 '24시' 표시를 뺀다 */
export function normal(name) {
  return plain(String(name).replace(/24\s*시(간)?/g, ''));
}

/** '소아청소년과의원', '동물의료센터' 같은 공통 말을 뗀 고유한 부분 */
export function core(name, kind) {
  let s = normal(name);
  for (let i = 0; i < 3; i += 1) s = s.replace(KIND[kind], '');
  return s;
}

/** 이름 끝의 괄호와 앞뒤에 붙은 동네 이름을 떼 본다 */
export function variants(name, places = []) {
  const base = String(name).replace(/\([^)]*\)/g, ' ').trim();
  const out = new Set([String(name), base]);
  for (const p of places) {
    if (p.length < 2) continue;
    if (base.replace(/^24\s*시\s*/, '').startsWith(p)) out.add(base.replace(/^24\s*시\s*/, '').slice(p.length));
    if (base.endsWith(`${p}점`)) out.add(base.slice(0, -p.length - 1));
  }
  return [...out].filter((v) => normal(v).length > 1);
}

/**
 * @param candidates 그 지역의 병원들 [{name, …}]
 * @returns {{how:'exact'|'core'|null, hits:object[]}}
 */
export function match(name, candidates, kind, places = []) {
  for (const v of variants(name, places)) {
    const hits = candidates.filter((c) => normal(c.name) === normal(v));
    if (hits.length) return { how: 'exact', hits };
  }
  for (const v of variants(name, places)) {
    const k = core(v, kind);
    if (k.length < 2) continue;
    const hits = candidates.filter((c) => core(c.name, kind) === k || variants(c.name, places).some((x) => core(x, kind) === k));
    if (hits.length) return { how: 'core', hits };
  }
  return { how: null, hits: [] };
}
