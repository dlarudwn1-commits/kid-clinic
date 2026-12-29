// QR로 연 화면: 종이에 적힌 병원을 새 자료와 견줘 바뀐 칸을 고쳐 보여 준다.
import { decodePaper, checkPaper, paperRows, changed, callNow } from './lib/paper.js';
import { cellsAround, distance } from './lib/geo.js';
import { status, clock } from './lib/hours.js';
import { toPlace, esc, dateText, mapTo, newTab } from './lib/view.js';

const $ = (id) => document.getElementById(id);
const load = async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(r.status); return r.json(); };
const code = new URLSearchParams(location.search).get('c');
const paper = decodePaper(code);

const big = (p, word) => `<p class="acts"><a class="call" href="tel:${esc(p.tel)}">${word} 전화하기 <span>${esc(p.name)} ${esc(p.tel)}</span></a><a class="way" href="${esc(mapTo(p))}" ${newTab}>길찾기</a></p>`;

async function check() {
  $('intro').hidden = true; $('checked').hidden = false;
  $('paper-title').textContent = '종이를 새 자료와 맞춰 보는 중입니다';
  $('paper-again').hidden = true;
  const slow = setTimeout(() => { $('paper-note').textContent = '자료를 받는 데 시간이 걸리고 있습니다. 급하면 종이에 적힌 번호나 119로 바로 전화하세요.'; }, 5000);
  try {
    const info = await load('../data/info.json');
    const cell = async (kind, c) => (info.cells[kind].includes(c) ? (await load(`../data/${kind}/${c}.json`)).map((r) => toPlace(kind, r)) : []);
    const found = await Promise.all(paper.clinics.map(async (x) => (await cell(x.kind, x.cell)).find((p) => p.id === x.id) ?? null));
    const known = found.filter(Boolean);
    const [y, x] = (paper.clinics[0]?.cell ?? '').split('_').map(Number);
    const me = known.length ? { lat: known.reduce((s, p) => s + p.lat, 0) / known.length, lon: known.reduce((s, p) => s + p.lon, 0) / known.length } : paper.clinics.length ? { lat: (y + 0.5) / 4, lon: (x + 0.5) / 4 } : null;
    const near = {};
    for (const kind of ['kid', 'pet']) near[kind] = me ? (await Promise.all(cellsAround(me).map((c) => cell(kind, c)))).flat().map((p) => ({ ...p, km: distance(me, p) })).sort((a, b) => a.km - b.km) : [];
    const rows = checkPaper(paper, found, (kind) => near[kind]);
    const n = changed(rows);
    const days = Math.max(Math.round((Date.now() - Date.parse(`${paper.made}T00:00:00+09:00`)) / 864e5 - 0.5), 0);
    $('paper-title').textContent = n ? `${rows.length}칸 가운데 ${n}칸이 바뀌었습니다` : '종이 그대로 쓰셔도 됩니다';
    $('paper-note').textContent = `${dateText(paper.made)}의 자료로 만든 종이입니다${days ? ` (${days}일 전)` : ''}. ${dateText(info.publicAt ?? info.week)}에 받은 병원 자료와 맞춰 봤습니다.`;
    const now = new Date();
    const call = callNow(found, now);
    $('call-now').innerHTML = `${call.kid ? `<h2>지금 아이가 아프면</h2>${big(call.kid, '소아과에')}<p class="note">${clock(status(call.kid.hours, now).closesAt)}까지 진료로 등록돼 있습니다.</p>` : '<h2>종이에 적힌 소아과는 지금 모두 닫혔습니다</h2><p><a class="plain" href="../?find=kid">지금 여는 곳 찾기</a></p>'}${call.pet ? `<h2>지금 반려동물이 아프면</h2>${big(call.pet, '동물병원에')}` : ''}`;
    $('paper-rows').innerHTML = paperRows(rows);
    $('paper-new').hidden = !n;
  } catch {
    $('paper-title').textContent = '새 자료를 불러오지 못했습니다';
    $('paper-note').textContent = '종이에 적힌 번호로 먼저 전화하세요. 인터넷이 되면 다시 눌러 주세요.';
    $('paper-again').hidden = false;
  }
  clearTimeout(slow);
}
$('paper-again').addEventListener('click', check);
if (paper) check();
else if (code) $('paper-bad').hidden = false;
