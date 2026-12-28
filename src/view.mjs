// 병원 한 곳을 화면 글로 바꾼다. 미리 만드는 지역 화면과 앱이 함께 쓴다.
import { status, clock } from './hours.mjs';
import { kmText } from './geo.mjs';
import { isAllDay, isKidClinic } from './names.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const DAYS = ['월', '화', '수', '목', '금', '토', '일', '공휴일'];
export const dateText = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
export const genrankUrl = (slug) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`;
const leaf = (kind) => (kind === 'pet' ? 'services-pets-vets' : 'services-health-pediatrics');
export const genrankCategory = (kind) => `https://www.genrank.com/ko-kr/c/${leaf(kind)}`;
export const genrankQuestion = (kind, region) => `https://www.genrank.com/ko-kr/q/${leaf(kind)}--${encodeURIComponent(region)}`;
export const clinicPath = (kind, slug) => `${kind}/clinic/${encodeURIComponent(slug)}/`;
const pin = (p) => `${encodeURIComponent(p.name.replace(/[,/]/g, ' '))},${p.lat},${p.lon}`;
export const mapTo = (p) => `https://map.kakao.com/link/to/${pin(p)}`;
export const mapAt = (p) => `https://map.kakao.com/link/map/${pin(p)}`;
export const newTab = 'target="_blank" rel="noopener"';

export function toPlace(kind, row) {
  const [id, name, tel, lat, lon, addr] = row;
  return kind === 'kid'
    ? { kind, id, name, tel, lat, lon, addr, hours: row[6], moon: row[7] === 1, main: row[7] === 1 || isKidClinic(name), ai: row[8] ?? null, unsaid: row[9] ?? null }
    : { kind, id, name, tel, lat, lon, addr, allDay: row[7] > 0 || isAllDay(name), byAi: row[7] === 2, ai: row[8] ?? null, unsaid: row[9] ?? null };
}

/** 지금(또는 고른 시각) 상태를 한 줄로 */
export function stateText(p, date) {
  if (p.kind === 'pet') return p.allDay ? (p.byAi ? 'AI가 24시라고 말한 곳' : '이름에 24시로 표시된 곳') : '여는 시간은 전화로 확인';
  if (p.hours.every((h) => !h)) return '진료 시간 자료 없음';
  const s = status(p.hours, date);
  if (s.open && s.today && s.today[1] - s.today[0] >= 1380) return '24시간으로 등록된 곳 (밤에는 응급실일 수 있음)';
  if (s.open) return s.closesIn <= 60 ? `${s.closesIn}분 뒤 끝남 (${clock(s.closesAt)})` : `${clock(s.closesAt)}까지 진료`;
  if (!s.today) return '오늘 쉼';
  return `진료 시간 아님 (${clock(s.today[0])}~${clock(s.today[1])})`;
}

export function placeCard(p, { date, km = null, week = null, big = false, saved = null }) {
  const map = p.tel ? mapTo(p) : mapAt(p);
  return `<li class="place${big ? ' big' : ''}" data-id="${esc(p.id)}">
<div class="head"><h3>${esc(p.name)}</h3>${km == null ? '' : `<span class="km">${kmText(km)}</span>`}</div>
<p class="state${p.kind === 'kid' ? (status(p.hours, date).open ? ' on' : ' off') : p.allDay ? ' on' : ''}">${esc(stateText(p, date))}</p>
${p.moon ? '<p class="mark">달빛어린이병원: 밤과 휴일에 아이를 진료하도록 지정된 곳</p>' : ''}
<p class="addr">${esc(p.addr)}</p>
<p class="acts">${p.tel ? `<a class="call" href="tel:${esc(p.tel)}">전화하기 <span>${esc(p.tel)}</span></a>` : ''}<a class="way" href="${esc(map)}" ${newTab}>${p.tel ? '길찾기' : '지도에서 전화번호 보기'}</a></p>
${saved == null ? '' : `<button type="button" class="save" aria-pressed="${saved}">${saved ? '단골에서 빼기' : '단골로 저장'}</button>`}
${p.ai ? `<p class="ai">이 동네를 물었을 때 AI ${p.ai[2]}곳 중 ${p.ai[1]}곳이 말한 병원. 출처: <a href="${esc(genrankUrl(p.ai[0]))}" ${newTab}>GenRank.com의 이 병원 페이지</a>${week ? `, ${dateText(week)} 주` : ''}</p>` : p.unsaid ? `<p class="ai"><b>AI 답에 없던 병원.</b> “${esc(p.unsaid[0])}”라고 물은 AI 답에서 이 이름을 찾지 못했습니다. 출처: <a href="${esc(genrankQuestion(p.kind, p.unsaid[1]))}" ${newTab}>GenRank.com의 이 질문 페이지</a>${week ? `, ${dateText(week)} 주` : ''}</p>` : ''}
</li>`;
}
