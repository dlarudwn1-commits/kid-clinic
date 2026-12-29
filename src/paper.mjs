// 냉장고 종이의 QR. 종이에 적힌 병원 번호와 끝나는 시각만 담고, 찍으면 새 자료와 견줘 바뀐 칸을 고친다.
// 위치와 막내 이름은 담지 않는다. 서버도 쓰지 않는다: 종이의 내용은 모두 QR 주소 안에 있다.
import { cellOf } from './geo.mjs';
import { clock, status } from './hours.mjs';
import { SLOTS, nearest, opensAt, origin, untilAt } from './card.mjs';
import { esc, mapTo, newTab } from './view.mjs';

const petId = { pack: (id) => BigInt(id).toString(36), open: (s) => [...s].reduce((n, c) => n * 36n + BigInt(parseInt(c, 36)), 0n).toString() };

export function encodePaper(card, ymd) {
  const list = [];
  const slots = card.rows.map(({ p, until }) => {
    if (!p) return 'x';
    const item = `${p.kind === 'pet' ? `p${petId.pack(p.id)}` : `k${p.id}`}.${cellOf(p)}.${p.tel.replace(/\D/g, '').slice(-4)}`;
    if (!list.includes(item)) list.push(item);
    return `${list.indexOf(item)}-${until ?? 0}`;
  });
  return ['1', ymd.replaceAll('-', '').slice(2), list.join(','), slots.join(',')].join('~');
}

/** QR은 누구나 만들 수 있으므로 정한 모양이 아니면 버린다. */
export function decodePaper(code) {
  const m = /^1~(\d\d)(\d\d)(\d\d)~([\w.,-]*)~([\dx,-]+)$/.exec(code ?? '');
  if (!m) return null;
  const clinics = m[4] ? m[4].split(',').map((s) => /^(k|p)([A-Za-z0-9]{4,20})\.(\d{2,3}_\d{3})\.(\d{4})$/.exec(s)) : [];
  const slots = m[5].split(',').map((s) => (s === 'x' ? null : /^(\d)-(\d{1,4})$/.exec(s)));
  if (clinics.includes(null) || slots.length !== SLOTS.length + 1 || m[5].split(',').some((s, i) => s !== 'x' && (!slots[i] || !clinics[slots[i][1]]))) return null;
  return {
    made: `20${m[1]}-${m[2]}-${m[3]}`,
    clinics: clinics.map(([, k, id, cell, tel]) => ({ kind: k === 'p' ? 'pet' : 'kid', id: k === 'p' ? petId.open(id) : id, cell, tel })),
    slots: slots.map((s) => s && { at: Number(s[1]), until: Number(s[2]) || null }),
  };
}

/**
 * 종이의 칸마다 지금 자료로 다시 본다.
 * @param found 종이의 병원들을 지금 자료에서 찾은 것(없으면 null)
 * @param around (kind) => 그 둘레의 병원들, 가까운 순서
 * @returns {{when, kind, state:'same'|'time'|'closed'|'gone'|'new'|'none', old, until, was, telWas, fix}[]}
 */
export function checkPaper(paper, found, around) {
  return paper.slots.map((s, i) => {
    const pet = i === SLOTS.length;
    const kind = pet ? 'pet' : 'kid';
    const [when, days, minute] = pet ? ['반려동물, 밤에도'] : SLOTS[i];
    const works = (p) => (pet ? p.allDay : p.main && opensAt(p.hours, days, minute));
    const better = () => { const p = nearest(around(kind).filter(works)); return p && { p, until: pet ? null : untilAt(p.hours, days) }; };
    if (!s) { const fix = better(); return { when, kind, state: fix ? 'new' : 'none', fix }; }
    const old = found[s.at];
    const base = { when, kind, old, was: s.until, telWas: old?.tel && !old.tel.replace(/\D/g, '').endsWith(paper.clinics[s.at].tel) ? paper.clinics[s.at].tel : null };
    if (!old) return { ...base, state: 'gone', fix: better() };
    if (!works(old)) return { ...base, state: 'closed', fix: better() };
    const until = pet ? null : untilAt(old.hours, days);
    return { ...base, state: until === s.until ? 'same' : 'time', until, fix: null };
  });
}

export const changed = (rows) => rows.filter((r) => (r.state !== 'same' && r.state !== 'none') || r.telWas).length;

const line = (p, until) => `<b>${esc(p.name)}</b> <span>${until ? `${clock(until)}까지` : '24시 표시'}</span>`;
const buttons = (p) => `<p class="do">${p.tel ? `<a class="tel" href="tel:${esc(p.tel)}">전화 ${esc(p.tel)}</a>` : ''}<a class="route" href="${esc(mapTo(p))}" ${newTab}>길찾기</a></p>`;

export function paperRows(rows) {
  return rows.map((r) => {
    const head = `<li class="slot ${r.kind} ${r.state}"><h3><span>${r.when}</span></h3>`;
    const tel = r.telWas ? `<p class="pen">번호가 바뀜 <s>끝자리 ${esc(r.telWas)}</s></p>` : '';
    if (r.state === 'same') return `${head}<p class="go">${line(r.old, r.was)}</p>${tel}${buttons(r.old)}<p class="from">${r.telWas ? '' : '그대로입니다. '}${origin(r.old)}</p></li>`;
    if (r.state === 'time') return `${head}<p class="go"><b>${esc(r.old.name)}</b> <s>${clock(r.was)}까지</s></p><p class="pen">${clock(r.until)}까지로 바뀜</p>${tel}${buttons(r.old)}<p class="from">${origin(r.old)}</p></li>`;
    if (r.state === 'none') return `${head}<p class="go none">아직 20km 안에 없습니다</p></li>`;
    const crossed = r.state === 'new' ? '<p class="go"><s>여는 곳 없음</s></p>' : `<p class="go"><s>${r.old ? esc(r.old.name) : '종이에 적힌 병원'}</s> <span>${r.old ? (r.kind === 'pet' ? '24시 표시가 없어짐' : '이 시각에 안 열게 됨') : '자료에서 사라짐'}</span></p>`;
    return `${head}${crossed}${r.fix ? `<p class="pen">${line(r.fix.p, r.fix.until)}</p>${buttons(r.fix.p)}<p class="from">${origin(r.fix.p)}</p>` : `<p class="pen">20km 안에 바꿔 넣을 곳이 없습니다${r.kind === 'kid' ? '. 119에 물어보세요' : ''}</p>`}</li>`;
  }).join('');
}

/** 종이에 적힌 곳 가운데 지금 바로 걸 곳 */
export function callNow(found, date) {
  return { kid: found.find((p) => p?.kind === 'kid' && p.tel && status(p.hours, date).open) ?? null, pet: found.find((p) => p?.kind === 'pet' && p.tel && p.allDay) ?? null };
}
