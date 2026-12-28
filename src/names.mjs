// AI가 말한 병원 이름을 공공자료의 병원 이름과 맞춘다.
const plain = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export const isAllDay = (name) => /24\s*시|365\s*일?\s*24|24\s*hour/i.test(String(name));

/** 이름부터 아이를 보는 병원인지. 소아청소년과로 등록된 곳에는 내과, 정형외과 등도 많다. */
export const isKidClinic = (name) => /소아|아동|어린이|아이들병원/.test(name);

/** 소아청소년과로 등록돼 있어도 아픈 아이가 갈 곳으로 보기 어려운 병원 */
export const isOtherField = (name) => !isKidClinic(name) && /치과|한의원|한방|성형|피부|안과|비뇨|정신|요양|재활|통증|신경외과|정형외과|항문|유방|건진|검진|보건/.test(name);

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
  // "○○의료재단분당제생병원"처럼 앞에 법인 이름이 붙은 등록 이름. 하나로 정해질 때만 인정한다.
  for (const v of variants(name, places)) {
    const n = normal(v);
    if (n.length < 5 || core(v, kind).length < 2) continue;
    const hits = candidates.filter((c) => normal(c.name).endsWith(n));
    if (hits.length === 1) return { how: 'core', hits };
  }
  return { how: null, hits: [] };
}
