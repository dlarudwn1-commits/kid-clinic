import { cellsAround, distance, inKorea, kmText } from './lib/geo.js';
import { status } from './lib/hours.js';
import { toPlace, placeCard, esc } from './lib/view.js';

const $ = (id) => document.getElementById(id);
const NAME = { kid: '소아과', pet: '동물병원' };
let state = null; // {kind, me, places, shown, date|null}
let info = null;

const load = async (path) => {
  const res = await fetch(path);
  if (!res.ok) throw new Error(res.status);
  return res.json();
};

function locate() {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) { no(new Error('none')); return; }
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no, { timeout: 15000, maximumAge: 120000 });
  });
}

function show(title, said = '') {
  $('start').hidden = true; $('towns').hidden = true; if ($('fact')) $('fact').hidden = true; $('result').hidden = false;
  $('result-title').textContent = title; $('said').textContent = said;
}

function reset() {
  for (const id of ['when', 'more', 'near', 'closed', 'egen', 'town']) $(id).hidden = true;
  $('list').replaceChildren(); $('near-list').replaceChildren(); $('closed-list').replaceChildren(); $('time').value = ''; $('now').hidden = true;
}

/** 위치를 쓸 수 없으면 동네를 골라 그 둘레에서 찾는다. */
async function askTown(kind, chosen = '') {
  try { info ??= await load('data/info.json'); } catch { $('towns').hidden = false; return; }
  $('town-pick').innerHTML = `<option value="">동네 고르기</option>${info.towns.map(([n]) => `<option${n === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}`;
  $('town').hidden = false; $('town').dataset.kind = kind;
}

async function find(kind, at = null) {
  reset(); $('sos').hidden = kind === 'pet';
  show(`가까운 ${NAME[kind]}${kind === 'kid' ? '를' : '을'} 찾는 중입니다`, at ? '' : '위치를 물으면 허용을 눌러 주세요.');
  if (at) await askTown(kind, at[0]);
  $('result-title').focus({ preventScroll: true }); scrollTo(0, 0);
  let me = null;
  if (at) me = { lat: at[1], lon: at[2] };
  else {
    try { me = await locate(); } catch (e) {
      show('위치를 알 수 없습니다', e.code === 1 ? '위치 사용이 꺼져 있습니다. 브라우저 설정에서 허용하거나, 동네를 골라 주세요.' : '잠시 뒤 다시 누르거나, 동네를 골라 주세요.');
    }
    if (me && !inKorea(me)) { me = null; show('국내에서만 찾을 수 있습니다', '동네를 골라 주세요.'); }
  }
  if (!me) { await askTown(kind); return; }
  state = { kind, me, ring: 0, places: [], shown: 3, date: null };
  await refresh();
}

const isOpen = (p, date) => (p.kind === 'kid' ? status(p.hours, date).open : p.allDay);
const main = (p) => p.kind === 'pet' || p.main;

async function placesAround(kind, me, ring) {
  info ??= await load('data/info.json');
  const cells = cellsAround(me, ring).filter((c) => info.cells[kind].includes(c));
  const rows = (await Promise.all(cells.map((c) => load(`data/${kind}/${c}.json`)))).flat();
  return rows.map((r) => toPlace(kind, r)).map((p) => ({ ...p, km: distance(me, p) })).sort((x, y) => x.km - y.km);
}

/** 위치를 이미 허용한 기기에서는 앱을 열자마자 버튼에 내 주변 결과를 적는다. 허용 전에는 묻지 않는다. */
async function glance() {
  const allowed = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (allowed?.state !== 'granted') return;
  try {
    const me = await locate();
    if (!inKorea(me)) return;
    for (const kind of ['kid', 'pet']) {
      const open = (await placesAround(kind, me, 1)).filter((p) => main(p) && isOpen(p, new Date()));
      const near = open.filter((p) => p.km <= 10).length;
      const text = !open.length || open[0].km > 20 ? '' : kind === 'kid'
        ? `지금 여는 곳 ${kmText(open[0].km)}${near > 1 ? `, 10km 안에 ${near}곳` : ''}`
        : `24시 표시된 곳 ${kmText(open[0].km)}${near > 1 ? `, 10km 안에 ${near}곳` : ''}`;
      if (text) document.querySelector(`.pick.${kind} span`).textContent = text;
    }
  } catch { /* 버튼을 누르면 다시 찾는다 */ }
}

/** 가까운 칸부터 받고, 연 곳이 모자라면 60km까지 넓힌다. */
async function refresh() {
  const mine = state;
  try {
    for (const ring of [1, 3]) {
      if (mine.ring < ring) {
        mine.places = await placesAround(mine.kind, mine.me, ring);
        mine.ring = ring;
      }
      const date = mine.date ?? new Date();
      if (mine.places.filter((p) => p.km <= 20 && main(p) && isOpen(p, date)).length >= 3) break;
    }
    if (state === mine) draw();
  } catch {
    if (state !== mine) return;
    info = null; reset();
    show('병원 자료를 불러오지 못했습니다', '인터넷 연결을 확인하고 다시 눌러 주세요. 급하면 119에 전화해 문 연 병원을 물어볼 수 있습니다.');
    $('back').focus();
  }
}

function draw() {
  const { kind, places, shown } = state;
  const date = state.date ?? new Date();
  const open = places.filter((p) => p.km <= 60 && isOpen(p, date) && main(p));
  const near = kind === 'kid' ? places.filter((p) => !p.main && p.km <= 30 && isOpen(p, date)).slice(0, 3) : [];
  const when = state.date ? '그 시각에' : '지금';
  // 동물병원은 24시 표시가 있는 곳을 먼저, 그다음 가까운 곳을 보여 준다.
  const list = kind === 'kid' ? open : [...open.slice(0, 3), ...places.filter((p) => !open.slice(0, 3).includes(p))];
  if (kind === 'kid') {
    const far = open.length > 0 && open[0].km > 20;
    show(far ? `${when} 여는 소아과가 멀리 있습니다 (${kmText(open[0].km)})` : open.length ? `${when} 여는 가까운 소아과` : `${when} 여는 소아과가 60km 안에 없습니다`, open.length ? '진료가 일찍 끝날 수 있으니 전화부터 하세요.' : near.length ? '아래에 아이도 함께 보는 병원이 있습니다. 급하면 119에 전화하세요.' : '119에 전화하면 문 연 병원과 응급실을 안내받을 수 있습니다.');
  } else {
    show(open.length ? '24시로 표시된 가까운 동물병원' : '가까운 동물병원', '동물병원은 여는 시간 공공자료가 없습니다. 꼭 전화로 확인하세요.');
  }
  $('list').innerHTML = list.slice(0, shown).map((p, i) => placeCard(p, { date, km: p.km, week: info.week, big: i === 0 })).join('');
  $('egen').hidden = kind === 'pet' || (open.length > 0 && open[0].km <= 20);
  $('more').hidden = list.length <= shown;
  $('when').hidden = kind !== 'kid'; $('now').hidden = !state.date;
  $('near').hidden = !near.length;
  $('near-list').innerHTML = near.map((p) => placeCard(p, { date, km: p.km, week: info.week })).join('');
  const closed = kind === 'kid' ? places.filter((p) => p.ai && p.km <= 15 && !isOpen(p, date) && p.hours.some(Boolean)).slice(0, 5) : [];
  $('closed').hidden = !closed.length;
  $('closed-list').innerHTML = closed.map((p) => placeCard(p, { date, km: p.km, week: info.week })).join('');
}

for (const b of document.querySelectorAll('.pick')) b.addEventListener('click', () => find(b.dataset.kind));
$('back').addEventListener('click', () => { reset(); $('sos').hidden = false; state = null; $('result').hidden = true; $('start').hidden = false; $('towns').hidden = false; if ($('fact')) $('fact').hidden = false; scrollTo(0, 0); });
$('town-pick').addEventListener('change', () => { const t = info.towns.find(([n]) => n === $('town-pick').value); if (t) find($('town').dataset.kind, t); });
$('more').addEventListener('click', () => { state.shown += 5; draw(); });
$('time').addEventListener('change', () => { if (!state) return; state.date = $('time').value ? new Date(`${$('time').value}+09:00`) : null; state.shown = 3; refresh(); });
$('now').addEventListener('click', () => { $('time').value = ''; state.date = null; refresh(); });

// 홈 화면 바로가기에서 열면 바로 찾는다.
const asked = new URLSearchParams(location.search).get('find');
if (NAME[asked]) find(asked); else glance();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let prompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; $('install').hidden = false; });
$('install-go').addEventListener('click', async () => { await prompt?.prompt(); $('install').hidden = true; });
if (!installed && /iPhone|iPad/.test(navigator.userAgent)) $('install-ios').hidden = false;
