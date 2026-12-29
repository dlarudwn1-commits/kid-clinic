// 냉장고에 붙이는 응급표: 요일·시간마다 달려갈 병원을 한 곳씩 미리 정해 둔다. 미리 만드는 화면과 브라우저가 함께 쓴다.
import { clock } from './hours.mjs';
import { esc, dateText, genrankUrl, genrankQuestion, mapTo, newTab } from './view.mjs';

/** [이름, 요일 번호들(7은 공휴일), 분]. 평일은 닷새 모두 여는 곳만 고른다. */
export const SLOTS = [
  ['평일 밤 8시', [0, 1, 2, 3, 4], 1200],
  ['토요일 오후 4시', [5], 960],
  ['일요일 아침 10시', [6], 600],
  ['일요일 밤 8시', [6], 1200],
  ['공휴일 오후 3시', [7], 900],
];
export const opensAt = (hours, days, minute) => days.every((d) => hours[d] && minute >= hours[d][0] && minute < hours[d][1]);

/** 여러 날이면 가장 일찍 끝나는 날의 시각 */
export const untilAt = (hours, days) => Math.min(...days.map((d) => hours[d][1]));
/** 10km 안에서 AI가 말한 곳을 먼저, 없으면 20km 안에서 가장 가까운 곳. 전화번호가 있는 곳만 넣는다. places는 가까운 순서로 온다. */
export const nearest = (all) => { const list = all.filter((p) => p.tel); return list.find((p) => p.ai && p.km <= 10) ?? list.find((p) => p.km <= 20) ?? null; };

export function makeCard(kids, pets) {
  const rows = SLOTS.map(([when, days, minute]) => {
    const p = nearest(kids.filter((x) => x.main && opensAt(x.hours, days, minute)));
    return { kind: 'kid', when, p, until: p ? untilAt(p.hours, days) : null };
  });
  rows.push({ kind: 'pet', when: '반려동물, 밤에도', p: nearest(pets.filter((x) => x.allDay)), until: null });
  const got = rows.filter((r) => r.p);
  return { rows, said: got.filter((r) => r.p.ai).length, filled: got.length };
}

/** 병원마다 어디서 온 이름인지 적고 GenRank의 그 병원·질문 페이지로 잇는다. */
export function origin(p) {
  if (p.ai) return `<a href="${esc(genrankUrl(p.ai[0]))}" ${newTab}>AI ${p.ai[2]}곳 중 ${p.ai[1]}곳이 말한 병원</a>`;
  if (p.unsaid) return `<a href="${esc(genrankQuestion(p.kind, p.unsaid[1]))}" ${newTab}>AI 답에 없던 병원</a>`;
  return '<span>AI에게 묻지 않은 동네의 병원</span>';
}

/** 이어지는 칸의 병원과 끝나는 시각이 같으면 한 칸으로 묶는다. */
function grouped(rows) {
  const out = [];
  for (const r of rows) {
    const last = out.at(-1);
    if (last && last.kind === r.kind && last.p?.id === r.p?.id && last.until === r.until) last.whens.push(r.when);
    else out.push({ ...r, whens: [r.when] });
  }
  return out;
}

export function cardRows(card) {
  return grouped(card.rows).map(({ kind, whens, p, until }) => `<li class="slot ${kind}"><h3>${whens.map((w) => `<span>${w}</span>`).join(' ')}</h3>${p
    ? `<p class="go"><b>${esc(p.name)}</b> <span>${until ? `${clock(until)}까지` : '24시 표시'}</span></p><p class="do">${p.tel ? `<a class="tel" href="tel:${esc(p.tel)}">전화 ${esc(p.tel)}</a>` : ''}<a class="route" href="${esc(mapTo(p))}" ${newTab}>길찾기</a></p><p class="from">${origin(p)}</p>`
    : `<p class="go none">20km 안에 ${kind === 'kid' ? '여는 소아과가' : '24시 표시된 곳이'} 없습니다</p>${kind === 'kid' ? '<p class="do"><a class="tel" href="tel:119">전화 119</a></p><p class="from"><span>문 연 병원과 응급실을 물어볼 수 있습니다</span></p>' : ''}`}</li>`).join('');
}

/** @param ask [질문, 지역 slug] 그 동네를 재지 않으면 null */
export function cardSource(card, { ask, week }) {
  return ask
    ? `AI 답: <a href="${esc(genrankQuestion('kid', ask[1]))}" ${newTab}>GenRank.com “${esc(ask[0])}”</a>, ${dateText(week)} 주 측정. AI가 말한 병원 가운데 그 시각에 여는 곳을 먼저 넣어 ${card.filled}칸 중 ${card.said}칸을 채웠습니다. 시간은 국립중앙의료원에 등록된 것이니 가기 전에 전화하세요.`
    : '이 동네는 GenRank.com이 아직 재지 않아 공공자료로 채웠습니다. 시간은 국립중앙의료원에 등록된 것이니 가기 전에 전화하세요.';
}
