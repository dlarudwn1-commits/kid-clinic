// 지역 질문 화면: 고른 시각으로 AI 답안을 다시 채점한다.
import { sheetRows, verdict, whenText, shareText } from './lib/sheet.js';
import { kst } from './lib/hours.js';

const $ = (id) => document.getElementById(id);
const { sheet, models } = JSON.parse($('sheet-data').textContent);
const fromInput = (v) => new Date(`${v}+09:00`);
const toInput = (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 16);
const asked = new URLSearchParams(location.search).get('at');
let date = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(asked ?? '') && !Number.isNaN(+fromInput(asked)) ? fromInput(asked) : null; // null이면 지금

/** 다음에 오는 그 요일의 그 시각 */
function next(weekday, hour) {
  const now = new Date();
  const t = kst(now);
  let days = (weekday - t.weekday + 7) % 7;
  if (!days && t.minute >= hour * 60) days = 7;
  return fromInput(`${toInput(new Date(now.getTime() + days * 864e5)).slice(0, 10)}T${String(hour).padStart(2, '0')}:00`);
}

function draw(pressed) {
  const at = date ?? new Date();
  $('sheet-rows').innerHTML = sheetRows(sheet, at, { root: '../../', models });
  $('verdict').textContent = verdict(sheet, at);
  if (sheet.kind === 'pet') return;
  $('sheet-when').textContent = `${date ? '' : '지금, '}${whenText(at)} 기준`;
  $('sheet-time').value = toInput(at);
  for (const b of document.querySelectorAll('[data-at]')) b.setAttribute('aria-pressed', b.dataset.at === (pressed ?? (date ? '' : 'now')));
}

for (const b of document.querySelectorAll('[data-at]')) {
  b.addEventListener('click', () => {
    const [day, hour] = b.dataset.at.split('-').map(Number);
    date = b.dataset.at === 'now' ? null : next(day, hour);
    navigator.vibrate?.(8);
    draw(b.dataset.at);
    if (b.closest('table')) document.getElementById('exam').scrollIntoView({ behavior: 'smooth' });
  });
}
$('sheet-time')?.addEventListener('change', (e) => { if (e.target.value) { date = fromInput(e.target.value); draw(); } });
if ($('sheet-pick')) $('sheet-pick').hidden = false;
$('share').hidden = false;
$('share').addEventListener('click', async () => {
  const at = date ?? new Date();
  const url = `${location.origin}${location.pathname}${sheet.kind === 'kid' ? `?at=${toInput(at)}` : ''}`;
  const text = shareText(sheet, at);
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); $('share-said').textContent = '문구와 주소를 복사했습니다.'; }
  } catch (e) { if (e.name !== 'AbortError') $('share-said').textContent = '공유하지 못했습니다. 주소창의 주소를 복사해 주세요.'; }
});
draw();
