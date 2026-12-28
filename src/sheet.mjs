// AI 답안 채점: AI마다 말한 병원을 고른 시각의 등록 진료 시간과 맞춘다. 미리 만드는 화면과 브라우저가 함께 쓴다.
// 답안 자료(sheet): {kind, slug, question, week, items:[{n 이름, s GenRank slug, p 병원 화면 주소, h 진료 시간, a 24시 표시}], by:[[AI, [items 번호]]]}
import { status, clock, kst } from './hours.mjs';
import { esc, dateText, genrankUrl, genrankCategory, genrankQuestion, newTab, DAYS } from './view.mjs';

const AI_NAMES = [[/naver-ai-overview/, '네이버 AI 브리핑'], [/naver-ai-mode/, '네이버 AI 탭'], [/google-ai-overview/, '구글 AI 개요'], [/^openai\//, 'GPT'], [/^anthropic\//, 'Claude'], [/^google\//, 'Gemini']];
export const aiName = (id, models = {}) => AI_NAMES.find(([re]) => re.test(id))?.[1] ?? models[id] ?? id;

/** open 여는 곳, closed 닫힌 곳(동물병원은 24시 표시 없음), none 채점할 자료 없음 */
export function grade(item, kind, date) {
  if (!item.p) return 'none';
  if (kind === 'pet') return item.a ? 'open' : 'closed';
  if (!item.h || item.h.every((h) => !h)) return 'none';
  return status(item.h, date).open ? 'open' : 'closed';
}

/** 전체와 AI별로 '채점한 곳 가운데 연 곳'을 센다. 점수는 이 앱이 계산한 값이다. */
export function score(sheet, date) {
  const marks = sheet.items.map((x) => grade(x, sheet.kind, date));
  const count = (ids) => ({ open: ids.filter((i) => marks[i] === 'open').length, all: ids.filter((i) => marks[i] !== 'none').length });
  return { marks, total: count(marks.map((_, i) => i)), by: sheet.by.map(([ai, ids]) => ({ ai, ids, ...count(ids) })) };
}

export function whenText(date) {
  const t = kst(date);
  const [, m, d] = t.ymd.split('-').map(Number);
  return `${m}월 ${d}일 ${DAYS[t.weekday]}요일 ${clock(t.minute)}`;
}

export function verdict(sheet, date) {
  const { total } = score(sheet, date);
  if (!total.all) return '등록된 진료 시간과 맞춰 볼 수 있는 병원이 없습니다';
  if (sheet.kind === 'pet') return `AI가 말한 ${total.all}곳 중 24시 표시가 있는 곳은 ${total.open}곳`;
  return total.open ? `AI가 말한 ${total.all}곳 중 문 연 곳은 ${total.open}곳` : `AI가 말한 ${total.all}곳이 모두 닫혔습니다`;
}

const MARK = {
  open: '<svg class="mk o" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3C6 3 3 8 3.500 13c.5 5 4 8 9 7.500 6-.5 9-5 8.500-10C20.500 6 17 3.500 11 4.500"/></svg>',
  closed: '<svg class="mk x" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3 5 21"/></svg>',
  none: '<svg class="mk q" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
};
const words = (kind) => (kind === 'pet' ? { open: '24시 표시 있음', closed: '24시 표시 없음', none: '채점 못 함' } : { open: '문 엶', closed: '닫힘', none: '채점 못 함' });

export const legend = (kind) => { const w = words(kind); return `<p class="legend">${Object.keys(MARK).map((k) => `<span>${MARK[k]}${w[k]}</span>`).join('')}</p>`; };

/** @param root 사이트 첫 화면까지의 상대 주소 */
export function sheetRows(sheet, date, { root = '', models = {} } = {}) {
  const { marks, by } = score(sheet, date);
  const w = words(sheet.kind);
  return by.map((r) => `<li class="answer"><div class="who"><h3>${esc(aiName(r.ai, models))}</h3>${r.all ? `<b class="score"><i>${r.open}</i>/${r.all}</b>` : '<b class="score none">채점 못 함</b>'}</div>
<ol class="said">${r.ids.map((i) => {
    const x = sheet.items[i];
    const link = x.p ? `href="${root}${esc(x.p)}"` : `href="${esc(genrankUrl(x.s))}" ${newTab}`;
    return `<li class="${marks[i]}"><a ${link}>${MARK[marks[i]]}<span>${esc(x.n)}</span><span class="sr">${w[marks[i]]}</span></a>${x.p ? `<a class="src" href="${esc(genrankUrl(x.s))}" ${newTab} aria-label="${esc(x.n)}의 GenRank.com 페이지">출처</a>` : ''}</li>`;
  }).join('')}</ol></li>`).join('');
}

export const sheetSource = (sheet) => `<p class="ai">질문과 답: <a href="${esc(genrankQuestion(sheet.kind, sheet.slug))}" ${newTab}>GenRank.com “${esc(sheet.question)}” 페이지</a>, <a href="${esc(genrankCategory(sheet.kind))}" ${newTab}>${sheet.kind === 'pet' ? '동물병원' : '소아과'} 카테고리</a>, ${dateText(sheet.week)} 주 측정. 동그라미와 점수는 이 앱이 ${sheet.kind === 'pet' ? '이름의 24시 표시' : '국립중앙의료원 진료 시간'}와 맞춰 매긴 것이며 AI나 병원의 실력이 아닙니다.</p>`;

export function shareText(sheet, date) {
  return `AI ${sheet.by.length}곳에 “${sheet.question}”라고 묻고 ${sheet.kind === 'pet' ? '24시 표시를 확인했더니' : `${whenText(date)} 기준으로 채점했더니`}: ${verdict(sheet, date)}`;
}

/* 헛걸음 시간표: 아침 8시부터 밤 12시 전까지, 요일과 시간마다 AI가 말한 곳 가운데 몇 곳이 여는지 */
export const HOURS = Array.from({ length: 16 }, (_, i) => i + 8);
const openThen = (h, day, minute) => {
  const [today, before] = [h[day], h[(day + 6) % 7]];
  return Boolean((today && minute >= today[0] && minute < today[1]) || (before && before[1] > 1440 && minute < before[1] - 1440));
};

/** @returns {{all:number, cells:number[][], none:number}} cells[시간][요일] */
export function weekTable(sheet) {
  const list = sheet.items.filter((x) => x.p && x.h?.some(Boolean));
  const cells = HOURS.map((hour) => DAYS.slice(0, 7).map((_, day) => list.filter((x) => openThen(x.h, day, hour * 60)).length));
  return { all: list.length, cells, none: cells.flat().filter((n) => n === 0).length };
}

export function weekHtml(sheet) {
  const { all, cells } = weekTable(sheet);
  const shade = (n) => (n === 0 ? 'z' : n <= Math.max(1, all * 0.2) ? 'l' : n <= all * 0.6 ? 'm' : 'h');
  return `<table class="hours"><caption class="sr">요일과 시간마다 AI가 말한 ${all}곳 가운데 문 여는 곳의 수</caption><thead><tr><td></td>${DAYS.slice(0, 7).map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${HOURS.map((h, i) => `<tr><th scope="row">${h}시</th>${cells[i].map((n, d) => `<td><button type="button" class="${shade(n)}" data-at="${d}-${h}" aria-label="${DAYS[d]}요일 ${h}시, ${n}곳 엶">${n}</button></td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
