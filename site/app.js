import { cellsAround, distance, inKorea } from './lib/geo.js';
import { status } from './lib/hours.js';
import { toPlace, placeCard } from './lib/view.js';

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
  $('start').hidden = true; $('towns').hidden = true; $('result').hidden = false;
  $('result-title').textContent = title; $('said').textContent = said;
}

function reset() {
  for (const id of ['when', 'more', 'closed']) $(id).hidden = true;
  $('list').replaceChildren(); $('closed-list').replaceChildren(); $('time').value = ''; $('now').hidden = true;
}

async function find(kind) {
  reset(); $('sos').hidden = kind === 'pet';
  show(`가까운 ${NAME[kind]}를 찾는 중입니다`.replace('동물병원를', '동물병원을'), '위치를 물으면 허용을 눌러 주세요.');
  $('result-title').focus({ preventScroll: true }); scrollTo(0, 0);
  let me;
  try { me = await locate(); } catch (e) {
    show('위치를 알 수 없습니다', e.code === 1 ? '위치 사용이 꺼져 있습니다. 브라우저 설정에서 허용하거나, 아래에서 동네를 골라 주세요.' : '잠시 뒤 다시 누르거나, 아래에서 동네를 골라 주세요.');
    $('towns').hidden = false; return;
  }
  if (!inKorea(me)) { show('국내에서만 찾을 수 있습니다', '아래에서 동네를 골라 주세요.'); $('towns').hidden = false; return; }
  try {
    info ??= await load('data/info.json');
    let rows = [];
    for (const ring of [1, 3]) {
      const cells = cellsAround(me, ring).filter((c) => info.cells[kind].includes(c));
      rows = (await Promise.all(cells.map((c) => load(`data/${kind}/${c}.json`)))).flat();
      if (rows.length >= 20) break;
    }
    const places = rows.map((r) => toPlace(kind, r)).map((p) => ({ ...p, km: distance(me, p) })).sort((a, b) => a.km - b.km);
    state = { kind, places, shown: 3, date: null };
    draw();
  } catch {
    info = null;
    show('병원 자료를 불러오지 못했습니다', '인터넷 연결을 확인하고 다시 눌러 주세요. 급하면 119에 전화해 문 연 병원을 물어볼 수 있습니다.');
    $('back').focus();
  }
}

function draw() {
  const { kind, places, shown } = state;
  const date = state.date ?? new Date();
  const isOpen = (p) => (kind === 'kid' ? status(p.hours, date).open : p.allDay);
  const open = places.filter((p) => p.km <= 60 && isOpen(p));
  const when = state.date ? '그 시각에' : '지금';
  // 동물병원은 24시 표시가 있는 곳을 먼저, 그다음 가까운 곳을 보여 준다.
  const list = kind === 'kid' ? open : [...open.slice(0, 3), ...places.filter((p) => !open.slice(0, 3).includes(p))];
  if (kind === 'kid') {
    show(open.length ? `${when} 여는 가까운 소아과` : `${when} 여는 소아과가 60km 안에 없습니다`, open.length ? '진료가 일찍 끝날 수 있으니 전화부터 하세요.' : '119에 전화하면 문 연 병원과 응급실을 안내받을 수 있습니다.');
  } else {
    show(open.length ? '24시로 표시된 가까운 동물병원' : '가까운 동물병원', '동물병원은 여는 시간 공공자료가 없습니다. 꼭 전화로 확인하세요.');
  }
  $('list').innerHTML = list.slice(0, shown).map((p, i) => placeCard(p, { date, km: p.km, week: info.week, big: i === 0 })).join('');
  $('more').hidden = list.length <= shown;
  $('when').hidden = kind !== 'kid'; $('now').hidden = !state.date;
  const closed = kind === 'kid' ? places.filter((p) => p.ai && p.km <= 15 && !isOpen(p) && p.hours.some(Boolean)).slice(0, 5) : [];
  $('closed').hidden = !closed.length;
  $('closed-list').innerHTML = closed.map((p) => placeCard(p, { date, km: p.km, week: info.week })).join('');
}

for (const b of document.querySelectorAll('.pick')) b.addEventListener('click', () => find(b.dataset.kind));
$('back').addEventListener('click', () => { reset(); $('sos').hidden = false; state = null; $('result').hidden = true; $('start').hidden = false; $('towns').hidden = false; scrollTo(0, 0); });
$('more').addEventListener('click', () => { state.shown += 5; draw(); });
$('time').addEventListener('change', () => { if (!state) return; state.date = $('time').value ? new Date(`${$('time').value}+09:00`) : null; state.shown = 3; draw(); });
$('now').addEventListener('click', () => { $('time').value = ''; state.date = null; draw(); });

// 홈 화면 바로가기에서 열면 바로 찾는다.
const asked = new URLSearchParams(location.search).get('find');
if (NAME[asked]) find(asked);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let prompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; $('install').hidden = false; });
$('install-go').addEventListener('click', async () => { await prompt?.prompt(); $('install').hidden = true; });
if (!installed && /iPhone|iPad/.test(navigator.userAgent)) $('install-ios').hidden = false;
