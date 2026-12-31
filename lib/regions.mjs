// GenRank 지역과 공공자료의 주소를 잇는다.
const SIDO = [['서울', /^서울/], ['부산', /^부산/], ['대구', /^대구/], ['인천', /^인천/], ['광주', /^광주광역시|^전남광주통합특별시 (동|서|남|북|광산)구/], ['대전', /^대전/], ['울산', /^울산/], ['세종', /^세종/], ['경기', /^경기/],
  ['강원', /^강원/], ['충청북도', /^(충청북도|충북)/], ['충청남도', /^(충청남도|충남)/], ['전북', /^(전북|전라북도)/], ['전라남도', /^(전라남도|전남)/], ['경상북도', /^(경상북도|경북)/], ['경상남도', /^(경상남도|경남)/], ['제주', /^제주/]];

export function ancestry(region, byId) {
  const chain = [];
  for (let r = region; r && chain.length < 5; r = byId.get(r.parent_id)) chain.push(r);
  return chain;
}

/** 주소가 그 지역 안인지 */
export function inRegion(addr, chain) {
  const top = chain.find((r) => r.level === 'sido');
  const sido = top && SIDO.find(([k]) => top.name_ko.startsWith(k));
  if (sido && !sido[1].test(addr)) return false;
  const sigungu = chain.find((r) => r.level === 'sigungu');
  if (!sigungu) return Boolean(sido);
  const words = addr.split(/\s+/);
  return sigungu.name_ko.split(/\s+/).every((w) => words.includes(w));
}

/** 이름 앞뒤에 붙을 수 있는 동네 말: "분당", "성남", "판교" */
export function placeWords(region) {
  const words = [...region.name_ko.split(/\s+/), ...(region.aliases ?? [])].flatMap((w) => [w, w.replace(/(특별자치시|특별자치도|광역시|특별시|시|군|구|동)$/, '')]);
  return [...new Set(words)].filter((w) => w.length >= 2).sort((a, b) => b.length - a.length);
}
