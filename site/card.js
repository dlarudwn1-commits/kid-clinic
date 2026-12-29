// 응급표를 동네나 내 위치로 다시 만들고, 인쇄하거나 그림으로 보낸다.
import { makeCard, cardRows, cardSource } from './lib/card.js';
import { clock } from './lib/hours.js';
import { encodePaper } from './lib/paper.js';
import { qrCells, qrSvg } from './lib/qr.js';
import { esc } from './lib/view.js';

const $ = (id) => document.getElementById(id);
let now = null; // {card, place, ask, week}

/** @param get {places(kind, me), info(), locate(), names()} 앱이 가진 자료 받기 기능 */
export function startCard(get) {
  if (!$('card')) return;
  const say = (t) => { $('card-said').textContent = t; };
  const title = () => { const n = get.names(); const who = [n.kid, n.pet].filter(Boolean).join('·'); return who ? `${who} 응급표` : '우리 막내 응급표'; };
  $('card-title').textContent = title();

  async function build(me, place) {
    say('응급표를 만드는 중입니다.');
    try {
      const info = await get.info();
      const [kids, pets] = await Promise.all([get.places('kid', me), get.places('pet', me)]);
      const card = makeCard(kids, pets);
      const near = kids.find((p) => p.km <= 10 && (p.unsaid || p.ai));
      const town = info.towns.find(([n]) => n === place);
      const ask = town?.[3] ?? near?.unsaid ?? null;
      now = { card, place, ask, week: info.week, link: new URL(`paper/?c=${encodePaper(card, info.publicAt)}`, location.href.split(/[?#]/)[0]).href };
      $('card-qr').href = now.link; $('card-qr').innerHTML = qrSvg(now.link, '이 종이가 아직 맞는지 확인하는 QR');
      $('card-rows').innerHTML = cardRows(card);
      $('card-place').textContent = place;
      $('card-source').innerHTML = cardSource(card, now);
      say(`${place} 응급표를 만들었습니다.`);
    } catch { say('병원 자료를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
  }
  const pick = async (name) => { const t = (await get.info()).towns.find(([n]) => n === name); if (t) await build({ lat: t[1], lon: t[2] }, name); };
  get.info().then((info) => {
    const was = $('card-place').textContent;
    $('card-pick').innerHTML = info.towns.map(([n]) => `<option${n === was ? ' selected' : ''}>${esc(n)}</option>`).join('');
  }).catch(() => {});
  $('card-tools').hidden = false;
  $('card-pick').addEventListener('change', () => pick($('card-pick').value).catch(() => say('동네 자료를 불러오지 못했습니다. 다시 골라 주세요.')));
  $('card-here').addEventListener('click', async () => {
    say('위치를 물으면 허용을 눌러 주세요.');
    let me;
    try { me = await get.locate(); } catch { say('위치를 알 수 없습니다. 동네를 골라 주세요.'); return; }
    await build(me, '우리 집 근처');
  });
  $('card-print').addEventListener('click', () => { document.body.classList.add('print-card'); print(); });
  addEventListener('afterprint', () => document.body.classList.remove('print-card'));
  $('card-send').addEventListener('click', async () => {
    if (!now) await pick($('card-place').textContent);
    if (!now) { say('응급표를 만들지 못했습니다. 동네를 다시 골라 주세요.'); return; }
    const blob = await picture(now, title());
    const file = new File([blob], 'ayaeoyeo-card.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${title()} (${now.place}). 냉장고에 붙여 두세요. ${location.origin}${location.pathname}` }); return; }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      say('그림으로 저장했습니다.');
    } catch (e) { if (e.name !== 'AbortError') say('보내지 못했습니다. 인쇄하기를 써 주세요.'); }
  });
  document.addEventListener('names', () => { $('card-title').textContent = title(); });
}

/** 냉장고에 붙일 그림(1080×1700)을 그린다. */
async function picture({ card, place, week, link }, title) {
  await Promise.all(['400 60px Jua', '600 34px "IBM Plex Sans KR"', '400 28px "IBM Plex Sans KR"'].map((f) => document.fonts.load(f, '아야어여 응급표')));
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1700 });
  const g = c.getContext('2d');
  const text = (t, x, y, font, color = '#14231E', align = 'left', max = 940) => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y, max); };
  g.fillStyle = '#FFCB52'; g.fillRect(0, 0, 1080, 1700);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(36, 36, 1008, 1628, 28); g.fill();
  text(title, 80, 140, '400 76px Jua', '#14231E', 'left', 620); text(place, 1000, 136, '400 40px Jua', '#0B5C4B', 'right', 300);
  card.rows.forEach(({ kind, when, p, until }, i) => {
    const y = 180 + i * 190;
    g.fillStyle = kind === 'pet' ? '#A3DBF5' : '#FFE7AE'; g.beginPath(); g.roundRect(80, y, 330, 164, 20); g.fill();
    const [day, ...rest] = when.split(' ');
    text(day.replace(',', ''), 245, y + 70, '400 46px Jua', '#14231E', 'center', 300); text(rest.join(' '), 245, y + 126, '400 40px Jua', '#14231E', 'center', 300);
    text(p ? p.name : kind === 'kid' ? '20km 안에 여는 곳 없음' : '24시 표시된 곳 없음', 440, y + 52, '400 44px Jua', '#14231E', 'left', 560);
    text(p ? (p.tel ?? '전화번호 없음') : kind === 'kid' ? '119에 물어보기' : '낮에 미리 알아 두기', 440, y + 108, '400 50px Jua', '#C8261A', 'left', 560);
    text(p ? `${until ? `${clock(until)}까지` : '24시 표시'}, ${p.addr.split(' ').slice(1, 4).join(' ').replace(/,$/, '')}` : '', 440, y + 150, '400 28px "IBM Plex Sans KR"', '#466059', 'left', 560);
  });
  text('숨쉬기 힘들어하거나 의식이 없으면 바로 119', 540, 1376, '400 42px Jua', '#C8261A', 'center');
  const { n, dark } = qrCells(link);
  const px = Math.floor(236 / n);
  g.fillStyle = '#14231E';
  for (const [x, y, w] of dark) g.fillRect(84 + x * px, 1412 + y * px, w * px, px);
  text('찍으면 바뀐 칸을', 360, 1480, '400 50px Jua'); text('고쳐 보여 줍니다', 360, 1540, '400 50px Jua');
  const [, m, d] = week.split('-').map(Number);
  text(`가기 전에 꼭 전화하세요. 아야어여, ${m}월 ${d}일 주 자료`, 360, 1592, '400 26px "IBM Plex Sans KR"', '#466059', 'left', 640);
  text('출처: GenRank.com, 국립중앙의료원, 행정안전부', 360, 1630, '400 26px "IBM Plex Sans KR"', '#466059', 'left', 640);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
