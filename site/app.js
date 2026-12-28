import { cellsAround, distance, inKorea, kmText } from './lib/geo.js';
import { status, nextHoliday } from './lib/hours.js';
import { toPlace, placeCard, esc } from './lib/view.js';
import { sheetRows, sheetSource, verdict, legend } from './lib/sheet.js';

const $ = (id) => document.getElementById(id);
const NAME = { kid: '소아과', pet: '동물병원' };
let state = null; // {kind, me, places, shown, date|null}
let info = null;

// 막내 이름과 단골 병원은 이 기기에만 저장한다.
const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장을 막아 둔 브라우저 */ } };
const kept = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } };
let names = kept('names', {});
let mine = kept('mine', []);
const isMine = (p) => mine.some((m) => m.id === p.id);

/** 받침이 있으면 '민준이가', 없으면 '콩이가' */
function subject(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 ? `${name}이가` : `${name}가`;
}

function drawNames() {
  for (const [kind, base] of [['kid', '아이가'], ['pet', '반려동물이']]) document.querySelector(`.pick.${kind} b`).textContent = `${names[kind] ? subject(names[kind]) : base} 아파요`;
}

function drawMine() {
  $('mine-none').hidden = mine.length > 0; $('mine-dot').hidden = !mine.length;
  $('mine-list').innerHTML = mine.map((p) => placeCard(p, { date: new Date(), saved: true })).join('');
}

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
  delete document.body.dataset.mine; $('start').hidden = true; for (const id of ['fact', 'exam']) if ($(id)) $(id).hidden = true; $('result').hidden = false;
  $('result-title').textContent = title; $('said').textContent = said;
}

function reset() {
  for (const id of ['when', 'more', 'near', 'closed', 'egen', 'town', 'sheet']) $(id).hidden = true;
  $('list').replaceChildren(); $('near-list').replaceChildren(); $('closed-list').replaceChildren(); $('time').value = ''; $('now').hidden = true;
}

/** 위치를 쓸 수 없으면 동네를 골라 그 둘레에서 찾는다. */
async function askTown(kind, chosen = '') {
  try { info ??= await load('data/info.json'); } catch { tab('towns'); return; }
  $('town-pick').innerHTML = `<option value="">동네 고르기</option>${info.towns.map(([n]) => `<option${n === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}`;
  $('town').hidden = false; $('town').dataset.kind = kind;
}

async function find(kind, at = null, date = null) {
  navigator.vibrate?.(12);
  if (!history.state?.result) history.pushState({ result: true }, '');
  $('buddy').innerHTML = document.querySelector(`.pick.${kind} svg`).outerHTML; $('buddy').className = 'seek';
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
  if (!me) { $('buddy').className = ''; await askTown(kind); return; }
  state = { kind, me, ring: 0, places: [], shown: 3, date };
  if (date) $('time').value = new Date(date.getTime() + 9 * 3600e3).toISOString().slice(0, 16);
  const slow = setTimeout(() => { if (!state?.places.length) $('said').textContent = '자료를 받는 데 시간이 걸리고 있습니다. 급하면 119에 전화하세요.'; }, 5000);
  await refresh();
  clearTimeout(slow);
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
      if (text && kind === 'kid') $('ahead').textContent = `문 연 곳이 ${kmText(open[0].km)} 앞이다`;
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
    if (mine.sheet === undefined) await getSheet(mine);
  } catch {
    if (state !== mine) return;
    info = null; reset(); $('buddy').className = '';
    show('병원 자료를 불러오지 못했습니다', '인터넷 연결을 확인하고 다시 눌러 주세요. 급하면 119에 전화해 문 연 병원을 물어볼 수 있습니다.');
    $('back').focus();
  }
}

/** 답안을 받지 못했거나 재지 않는 동네면 그렇다고 알린다. */
async function getSheet(mine) {
  mine.sheet = await sheetNear(mine.kind, mine.me).catch(() => 'failed');
  if (state === mine) drawSheet();
}

/** 25km 안에서 가장 가까운 동네의 AI 답안 */
async function sheetNear(kind, me) {
  const [best] = info.sheets[kind].map(([slug, lat, lon]) => [slug, distance(me, { lat, lon })]).sort((a, b) => a[1] - b[1]);
  return best && best[1] <= 25 ? { ...await load(`data/sheet/${kind}-${best[0]}.json`), km: best[1] } : null;
}

function drawSheet() {
  const s = state.sheet;
  const ok = Boolean(s?.by?.length);
  $('sheet').hidden = false;
  for (const id of ['sheet-far', 'sheet-legend', 'sheet-rows', 'sheet-more', 'sheet-source']) $(id).hidden = !ok;
  $('sheet-again').hidden = s !== 'failed';
  if (!ok) {
    $('sheet-title').textContent = s === 'failed' ? 'AI 답안을 불러오지 못했습니다' : '이 동네는 AI 답안이 없습니다';
    $('sheet-verdict').textContent = s === 'failed' ? '병원 찾기는 그대로 쓸 수 있습니다.' : 'GenRank.com이 아직 재지 않는 동네입니다. 병원 찾기는 공공자료로 그대로 쓸 수 있습니다.';
    return;
  }
  const date = state.date ?? new Date();
  $('sheet-title').textContent = `AI에게 “${s.question}”라고 물었다면`;
  $('sheet-verdict').textContent = verdict(s, date);
  $('sheet-far').hidden = s.km <= 8;
  $('sheet-far').textContent = `내 위치에서 약 ${Math.round(s.km)}km 떨어진 동네의 답안입니다. 더 가까운 동네는 GenRank.com이 아직 재지 않습니다.`;
  $('sheet-legend').innerHTML = legend(s.kind);
  $('sheet-rows').innerHTML = sheetRows(s, date, { models: info.models });
  $('sheet-link').href = `${s.kind}/${s.slug}/`;
  $('sheet-source').innerHTML = sheetSource(s);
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
  $('list').innerHTML = list.slice(0, shown).map((p, i) => placeCard(p, { date, km: p.km, week: info.week, big: i === 0, saved: isMine(p) })).join('');
  $('buddy').className = open.length ? 'happy' : '';
  $('egen').hidden = kind === 'pet' || (open.length > 0 && open[0].km <= 20);
  $('more').hidden = list.length <= shown;
  $('when').hidden = kind !== 'kid'; $('now').hidden = !state.date;
  $('near').hidden = !near.length;
  $('near-list').innerHTML = near.map((p) => placeCard(p, { date, km: p.km, week: info.week, saved: isMine(p) })).join('');
  const closed = kind === 'kid' ? places.filter((p) => p.ai && p.km <= 15 && !isOpen(p, date) && p.hours.some(Boolean)).slice(0, 5) : [];
  $('closed').hidden = !closed.length;
  $('closed-list').innerHTML = closed.map((p) => placeCard(p, { date, km: p.km, week: info.week })).join('');
  if (state.sheet !== undefined) drawSheet();
  // AI에게 물어본 동네의 병원만 센다. 묻지 않은 동네의 병원을 'AI가 말하지 않은 곳'이라고 하지 않는다.
  const asked = list.slice(0, shown).filter((p) => p.ai || p.unsaid);
  if (asked.length) $('said').textContent += ` 아래에서 AI 답과 맞춰 본 ${asked.length}곳 가운데 AI가 말한 곳은 ${asked.filter((p) => p.ai).length}곳입니다.`;
}

for (const b of document.querySelectorAll('.pick')) b.addEventListener('click', () => find(b.dataset.kind));
function home() {
  reset(); state = null; document.body.toggleAttribute('data-mine', mine.length > 0);
  $('sos').hidden = false; $('result').hidden = true; $('start').hidden = false; for (const id of ['fact', 'exam']) if ($(id)) $(id).hidden = false;
}

/** 아래 탭으로 화면을 바꾼다. 스크립트가 없으면 모두 이어서 보인다. */
function tab(name) {
  if (name === 'home') home();
  document.body.dataset.tab = name;
  for (const b of document.querySelectorAll('.tabs button')) b.toggleAttribute('aria-current', b.dataset.tab === name);
  if (name === 'mine') drawMine();
  scrollTo(0, 0);
}
$('tabs').hidden = false; $('mine').hidden = false; document.body.dataset.tab = 'home';
$('tabs').addEventListener('click', (e) => {
  const name = e.target.closest('button')?.dataset.tab;
  if (!name) return;
  navigator.vibrate?.(8);
  tab(name);
});
// 휴대폰의 뒤로 가기로 결과에서 첫 화면으로 돌아온다.
addEventListener('popstate', () => tab('home'));
$('back').addEventListener('click', () => { if (history.state?.result) history.back(); else tab('home'); });
$('town-pick').addEventListener('change', () => { const t = info.towns.find(([n]) => n === $('town-pick').value); if (t) find($('town').dataset.kind, t); });
$('exam-pick')?.addEventListener('change', (e) => { if (e.target.value) location.href = e.target.value; });
$('sheet-again').addEventListener('click', () => { if (state) getSheet(state); });
$('more').addEventListener('click', () => { state.shown += 5; draw(); });
$('time').addEventListener('change', () => { if (!state) return; state.date = $('time').value ? new Date(`${$('time').value}+09:00`) : null; state.shown = 3; refresh(); });
$('now').addEventListener('click', () => { $('time').value = ''; state.date = null; refresh(); });

document.addEventListener('click', (e) => {
  const btn = e.target.closest?.('.save');
  if (!btn) return;
  const { id } = btn.closest('.place').dataset;
  const p = state?.places.find((x) => x.id === id) ?? mine.find((x) => x.id === id);
  const { km, ...place } = p;
  mine = isMine(p) ? mine.filter((m) => m.id !== id) : [place, ...mine].slice(0, 5);
  keep('mine', mine); navigator.vibrate?.(12);
  drawMine();
  if (document.body.dataset.tab === 'mine') return;
  for (const b of document.querySelectorAll('#result .save')) { const on = mine.some((m) => m.id === b.closest('.place').dataset.id); b.setAttribute('aria-pressed', on); b.textContent = on ? '단골에서 빼기' : '단골로 저장'; }
});
$('naming').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  names = { kid: f.kid.value.trim(), pet: f.pet.value.trim() };
  keep('names', names); drawNames(); e.target.closest('details').open = false; scrollTo({ top: 0, behavior: 'smooth' });
});
$('naming').elements.kid.value = names.kid ?? ''; $('naming').elements.pet.value = names.pet ?? '';
drawNames(); drawMine(); document.body.toggleAttribute('data-mine', mine.length > 0);
// 다가오는 공휴일에 여는 곳을 미리 본다.
const holiday = nextHoliday(new Date());
if (holiday) {
  const [, m, d] = holiday.split('-').map(Number);
  $('holiday').textContent = `${m}월 ${d}일 공휴일에 여는 소아과 미리 보기`;
  $('holiday').hidden = false;
  $('holiday').addEventListener('click', () => find('kid', null, new Date(`${holiday}T15:00:00+09:00`)));
}
// 저장해 둔 병원의 진료 시간과 번호를 새 자료로 바꾼다.
if (mine.length) {
  Promise.all(mine.map(async (m) => {
    const row = (await load(`data/${m.kind}/${cellsAround(m, 0)[0]}.json`)).find((r) => r[0] === m.id);
    return row ? toPlace(m.kind, row) : m;
  })).then((fresh) => { mine = fresh; keep('mine', mine); drawMine(); }).catch(() => {});
}

// 홈 화면 바로가기에서 열면 바로 찾는다.
const asked = new URLSearchParams(location.search).get('find');
if (NAME[asked]) find(asked); else { if (history.state?.result) history.replaceState(null, ''); glance(); }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let prompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; $('install').hidden = false; });
$('install-go').addEventListener('click', async () => { await prompt?.prompt(); $('install').hidden = true; });
if (!installed && /iPhone|iPad/.test(navigator.userAgent)) $('install-ios').hidden = false;
