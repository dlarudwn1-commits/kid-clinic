import { esc, dateText, DAYS, genrankUrl, newTab, stateText } from './view.mjs';
import { clock } from './hours.mjs';

const TITLE = '우리집 막내가 아파요';
export const KIND = {
  kid: { button: '아이가 아파요', what: '소아과', dir: 'kid' },
  pet: { button: '반려동물이 아파요', what: '동물병원', dir: 'pet' },
};
const SOS = `<aside class="sos" id="sos"><p>아이가 숨쉬기 힘들어하거나 의식이 없으면</p><a href="tel:119">119 전화</a></aside>`;

const kidArt = `<svg class="art" viewBox="0 0 160 130" aria-hidden="true"><g class="bob"><path d="M36 128c2-22 20-30 40-30s38 8 40 30z" fill="#fff"/><path d="M58 104q18 12 36 0l3 12q-21 12-42 0z" fill="#E23D2E"/><circle cx="33" cy="66" r="9" fill="#FFE3CC"/><circle cx="117" cy="66" r="9" fill="#FFE3CC"/><circle cx="75" cy="62" r="42" fill="#FFE3CC"/><path d="M32 58C30 18 62 10 82 14c24 2 38 20 36 44-12-4-20-10-26-20-12 12-36 20-60 20z" fill="#2B2320"/><path d="M80 14q4-10 14-8-4 4-4 10z" fill="#2B2320"/><g class="eyes"><circle cx="60" cy="68" r="4.5" fill="#2B2320"/><circle cx="91" cy="68" r="4.5" fill="#2B2320"/></g><ellipse cx="50" cy="80" rx="8" ry="5" fill="#F58B73"/><ellipse cx="101" cy="80" rx="8" ry="5" fill="#F58B73"/><path class="sad" d="M68 90q8-7 16 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path class="glad" d="M65 85q11 12 22 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><g class="thermo"><path d="M86 89l38-15" stroke="#0B5C4B" stroke-width="10" stroke-linecap="round"/><path d="M97 84.5l22-8.7" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M97 84.5l14-5.5" stroke="#E23D2E" stroke-width="4" stroke-linecap="round"/></g></g></svg>`;
const petArt = `<svg class="art" viewBox="0 0 160 130" aria-hidden="true"><g class="bob"><path d="M42 128c0-20 16-28 38-28s38 8 38 28z" fill="#fff"/><path d="M56 106q24 13 48 0" fill="none" stroke="#E23D2E" stroke-width="8"/><circle cx="80" cy="117" r="6" fill="#FFCB52"/><g class="ear"><path d="M46 32q-26 4-22 46 2 14 18 4z" fill="#7A4A2B"/></g><g class="ear r"><path d="M114 32q26 4 22 46-2 14-18 4z" fill="#7A4A2B"/></g><path d="M80 20c30 0 42 20 42 44 0 26-20 42-42 42S38 90 38 64c0-24 12-44 42-44z" fill="#fff"/><path d="M84 20c28 2 38 20 38 44-18 8-36-10-38-44z" fill="#C98A5A"/><g class="eyes"><circle cx="64" cy="62" r="4.5" fill="#2B2320"/><circle cx="96" cy="62" r="4.5" fill="#2B2320"/></g><ellipse cx="80" cy="78" rx="10" ry="7" fill="#2B2320"/><ellipse cx="77" cy="76" rx="3" ry="1.6" fill="#fff"/><path d="M80 85v5" stroke="#2B2320" stroke-width="4"/><path class="sad" d="M68 97q12-9 24 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path class="glad" d="M66 90q14 14 28 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path d="M44 26l70 12-4 14-70-13z" fill="#fff" stroke="#0B5C4B" stroke-width="3"/><path d="M73 36l14 2.5M81 30l-2.5 14" stroke="#E23D2E" stroke-width="5"/></g></svg>`;
const sky = `<svg class="sky" viewBox="0 0 64 64" aria-hidden="true"><g class="sun"><circle cx="32" cy="32" r="13" fill="#FFB31F"/><path d="M32 6v8M32 50v8M6 32h8M50 32h8M14 14l5 5M45 45l5 5M50 14l-5 5M19 45l-5 5" stroke="#FFB31F" stroke-width="5" stroke-linecap="round"/></g><path class="moon" d="M40 10a23 23 0 1 0 15 32A19 19 0 0 1 40 10z" fill="#FFE08A"/></svg>`;

/** 점 하나가 병원 한 곳. 여는 곳만 켜진다. */
export function lights({ all, night }) {
  const cols = 39;
  // 켜진 점의 수가 실제 숫자와 똑같도록, 정해진 순서로 섞어 앞에서부터 고른다.
  const order = Array.from({ length: all }, (_, i) => i).sort((a, b) => ((a * 7919) % 1009) - ((b * 7919) % 1009) || a - b);
  const lit = new Set(order.slice(0, night));
  const d = (on) => Array.from({ length: all }, (_, i) => i).filter((i) => lit.has(i) === on).map((i) => `M${(i % cols) * 10 + 5} ${Math.floor(i / cols) * 10 + 5}h0`).join('');
  return `<svg class="lights" viewBox="0 0 ${cols * 10} ${Math.ceil(all / cols) * 10}" role="img" aria-label="점 ${all}개 가운데 ${night}개만 켜져 있습니다"><path class="offs" d="${d(false)}"/><path class="ons" d="${d(true)}"/></svg>`;
}

function layout(ctx, { path, title, description, body, app = false, noindex = false, image = 'home', jsonLd = null }) {
  const root = path === null ? (ctx.siteUrl || '/') : '../'.repeat(path.split('/').length - 1) || './';
  const url = ctx.siteUrl && path !== null ? `${ctx.siteUrl}${path}` : '';
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${url ? `<link rel="canonical" href="${esc(url)}">\n<meta property="og:url" content="${esc(url)}">\n` : ''}${ctx.fixture || noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="${TITLE}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(`${ctx.siteUrl || root}og/${image}.png`)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B5C4B">
<meta name="color-scheme" content="light dark">
<script>{const h=(new Date().getUTCHours()+9)%24;n=h>=19||h<7,d=document.documentElement.dataset;d.sun=n?"down":"up";d.sky=n||matchMedia("(prefers-color-scheme:dark)").matches?"night":"day"}</script>
<link rel="manifest" href="${root}app.webmanifest">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}icon-192.png">
<link rel="stylesheet" href="${root}fonts.css">
<link rel="stylesheet" href="${root}style.css">
${jsonLd && !ctx.fixture ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<', '\\u003c')}</script>\n` : ''}${app ? `<script type="module" src="${root}app.js"></script>\n` : ''}</head>
<body>
<a class="skip" href="#main">본문으로 가기</a>
${ctx.fixture ? '<p class="fixture">시험용 화면입니다. 병원 이름과 번호는 모두 지어낸 것입니다.</p>\n' : ''}<header class="top"><a class="brand" href="${root}">${TITLE}</a><a href="${root}about/">자료 안내</a></header>
<main id="main">
${body}
</main>
<footer>
<p>출처: <a href="https://www.genrank.com/ko-kr/r" ${newTab}>GenRank.com</a>${ctx.week ? ` (AI가 말한 병원, ${dateText(ctx.week)} 주 측정)` : ''}. 병원 정보는 국립중앙의료원과 행정안전부 공공자료${ctx.publicAt ? ` (${dateText(ctx.publicAt)}에 받음)` : ''}.</p>
<p>자료와 실제 진료가 다를 수 있으니 가기 전에 꼭 전화하세요. 병원을 추천하거나 증상을 판단하지 않습니다.${ctx.repoUrl ? ` <a href="${esc(ctx.repoUrl)}" ${newTab}>코드 보기</a>` : ''}</p>
</footer>
</body>
</html>
`;
}

const regionLinks = (ctx, kind, root) => `<ul class="towns">${ctx.regions.filter((r) => r.kind === kind).map((r) => `<li><a href="${root}${KIND[kind].dir}/${esc(r.slug)}/">${esc(r.name)}</a></li>`).join('')}</ul>`;

export function homePage(ctx) {
  return layout(ctx, {
    path: '', app: true, title: `${TITLE} | 지금 문 연 가까운 소아과와 24시 동물병원`,
    description: '버튼 한 번이면 내 위치에서 가까운, 지금 진료 중인 소아과와 24시 동물병원을 찾아 바로 전화할 수 있습니다. 밤과 휴일, 공휴일 진료 시간을 반영합니다.',
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebApplication', name: TITLE, applicationCategory: 'HealthApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, ...(ctx.siteUrl && { url: ctx.siteUrl }) },
    body: `${SOS}
<section id="start"><div class="hello"><h1>지금 문 연 병원을 찾아 드려요</h1>${sky}</div>
<p class="family">아이도 반려동물도, 모두 우리집 막내니까요.</p>
<div class="two">
<button type="button" class="pick kid" data-kind="kid">${kidArt}<b>아이가 아파요</b><span>가까운 소아과 찾기</span></button>
<button type="button" class="pick pet" data-kind="pet">${petArt}<b>반려동물이 아파요</b><span>가까운 동물병원 찾기</span></button>
</div>
<details class="naming"><summary>막내 이름 지어 주기</summary><form id="naming"><label>아이<input name="kid" maxlength="8" autocomplete="off" placeholder="예: 민준"></label><label>반려동물<input name="pet" maxlength="8" autocomplete="off" placeholder="예: 콩이"></label><button type="submit" class="plain">버튼에 넣기</button></form></details>
<p class="note">누르면 위치를 물어봅니다. 위치는 이 기기 안에서만 쓰고 어디로도 보내지 않습니다.</p>
<noscript><p class="note">이 기능은 자바스크립트가 필요합니다. 아래에서 동네를 고르면 진료 시간을 볼 수 있습니다.</p></noscript></section>
<section id="mine" hidden><h2>우리 막내 단골 병원</h2><p id="mine-none">아직 저장한 병원이 없습니다. 병원을 찾아 ‘단골로 저장’을 누르면 지금 여는지 여기서 바로 볼 수 있습니다.</p><ul id="mine-list" class="places"></ul></section>
<section id="result" hidden aria-live="polite"><p><button type="button" class="plain" id="back">처음으로</button></p><div class="found"><span id="buddy"></span><h2 id="result-title" tabindex="-1"></h2></div><p id="said" class="note"></p>
<p id="egen" hidden><a class="plain" href="https://www.e-gen.or.kr" ${newTab}>응급의료포털에서 응급실 찾기</a></p><ul id="list" class="places"></ul><button type="button" class="plain" id="more" hidden>더 보기</button>
<div id="town" class="when" hidden><label for="town-pick">동네를 골라 찾기</label><select id="town-pick"></select></div>
<div id="when" class="when" hidden><label for="time">다른 시각에 여는 곳 보기</label><input id="time" type="datetime-local"><button type="button" class="plain" id="now" hidden>지금으로</button></div>
<section id="near" hidden><h2>소아청소년과도 함께 보는 병원</h2><p class="note">내과나 가정의학과처럼 아이도 진료한다고 등록된 곳입니다. 전화로 아이 진료가 되는지 물어보세요.</p><ul id="near-list" class="places"></ul></section>
<section id="closed" hidden><h2>AI가 말했지만 이 시각엔 닫힌 곳</h2><p class="note">AI에게 물어 이 이름을 들었다면 헛걸음하지 마세요.</p><ul id="closed-list" class="places"></ul></section></section>
${ctx.fact ? `<section id="fact"><h2>일요일 저녁 8시, AI가 추천한 소아과는 몇 곳이나 열까요?</h2><p class="fact"><b>${ctx.fact.all}곳 중 ${ctx.fact.night}곳</b></p>
${lights(ctx.fact)}<p>AI에게 동네 소아과를 물어 나온 병원을 등록된 진료 시간과 맞춰 본 결과입니다. 일요일에 한 시간이라도 여는 곳은 ${ctx.fact.sunday}곳입니다. 이름만 듣고 나서면 헛걸음하기 쉽습니다.</p><p class="ai">출처: <a href="https://www.genrank.com/ko-kr/r" ${newTab}>GenRank.com</a>, ${dateText(ctx.week)} 주. 진료 시간은 국립중앙의료원 자료</p></section>` : ''}
<section id="towns"><h2>동네로 찾기</h2>
<h3>소아과</h3>${regionLinks(ctx, 'kid', '')}
<h3>동물병원</h3>${regionLinks(ctx, 'pet', '')}</section>
<section id="install" hidden><h2>급할 때 바로 열리게</h2><p>홈 화면에 두면 앱처럼 바로 열립니다.</p><p><button type="button" class="plain" id="install-go">홈 화면에 추가</button></p></section>
<section id="install-ios" hidden><h2>급할 때 바로 열리게</h2><p>사파리 아래쪽 공유 단추를 누르고 ‘홈 화면에 추가’를 고르면 앱처럼 바로 열립니다.</p></section>
<nav class="tabs" id="tabs" aria-label="화면 고르기" hidden>
<button type="button" data-tab="home" aria-current="page"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="14" r="9"/><path d="M21 21l7 7M14 10v8M10 14h8"/></svg>찾기</button>
<button type="button" data-tab="mine"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27C9 21 4 17 4 11.5A6.5 6.5 0 0 1 16 8a6.5 6.5 0 0 1 12 3.5C28 17 23 21 16 27z"/></svg>단골<i id="mine-dot" hidden></i></button>
<button type="button" data-tab="towns"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 29c6-7 10-12 10-17A10 10 0 0 0 6 12c0 5 4 10 10 17z"/><circle cx="16" cy="12" r="3.5"/></svg>동네</button>
</nav>`,
  });
}

function hoursLine(hours) {
  if (hours.every((h) => !h)) return '진료 시간 자료 없음';
  const cell = (h) => (h ? `${clock(h[0])}<br>${clock(h[1]).replace('다음 날 ', '익일 ')}` : '쉼');
  const same = JSON.stringify(hours[0]) !== 'null' && hours.slice(0, 5).every((h) => JSON.stringify(h) === JSON.stringify(hours[0]));
  const cols = same ? [['평일', hours[0]], ...[5, 6, 7].map((i) => [DAYS[i], hours[i]])] : DAYS.map((d, i) => [d, hours[i]]);
  return `<span class="week n${cols.length}">${cols.map(([d, h]) => `<span class="${h ? 'yes' : 'no'}"><b>${d}</b> <span>${cell(h)}</span></span>`).join(' ')}</span>`;
}

export function regionPage(ctx, r) {
  const k = KIND[r.kind];
  const found = r.items.filter((x) => x.places.length);
  const sunday = found.filter((x) => x.places.some((p) => p.hours?.[6]));
  const fact = r.kind === 'kid'
    ? (found.length ? `AI가 말한 이름 가운데 ${found.length}곳의 진료 시간을 찾았고, 그중 일요일에 여는 곳은 ${sunday.length}곳입니다.` : '')
    : `AI가 말한 이름 가운데 ${r.items.filter((x) => x.allDay).length}곳에 24시 표시가 있습니다.`;
  const row = (x) => x.places.slice(0, 3).map((p) => `<li class="place"><div class="head"><h3>${esc(p.name)}</h3></div>${r.kind === 'kid' ? `${hoursLine(p.hours)}` : `<p class="state">${stateText(p, new Date())}</p>`}${p.moon ? '<p class="mark">달빛어린이병원</p>' : ''}<p class="addr">${esc(p.addr)}</p>${p.tel ? `<p class="acts"><a class="call" href="tel:${esc(p.tel)}">전화하기 <span>${esc(p.tel)}</span></a></p>` : ''}<p class="ai">AI ${r.answers}곳 중 ${x.answers}곳이 말한 병원. 출처: <a href="${esc(genrankUrl(x.slug))}" ${newTab}>GenRank.com</a>, ${dateText(r.week)} 주</p></li>`).join('');
  const sorted = [...found].sort((a, b) => (r.kind === 'kid' ? Number(sunday.includes(b)) - Number(sunday.includes(a)) : Number(b.allDay) - Number(a.allDay)) || a.name.localeCompare(b.name, 'ko'));
  const missing = r.items.filter((x) => !x.places.length);
  return layout(ctx, {
    path: `${k.dir}/${r.slug}/`, image: `${r.kind}-${r.slug}`,
    title: r.kind === 'kid' ? `${r.name} 소아과 일요일·공휴일·야간 진료 시간 | ${TITLE}` : `${r.name} 24시 동물병원과 전화번호 | ${TITLE}`,
    description: `AI에게 “${r.question}”라고 물었을 때 나온 ${k.what}의 ${r.kind === 'kid' ? '요일별 진료 시간' : '24시 표시와 전화번호'}입니다. ${fact}`,
    body: `${r.kind === 'kid' ? SOS : ''}
<section><p><a class="plain" href="../../?find=${r.kind}">내 위치에서 찾기</a></p><h1>${esc(r.name)} ${r.kind === 'kid' ? '소아과, 일요일에도 여나요?' : '동물병원, 밤에도 여나요?'}</h1>
<p>${fact} 순위가 아니며, ${r.kind === 'kid' ? '일요일에 여는 곳부터' : '24시 표시가 있는 곳부터'} 보여 드립니다.</p></section>
<ul class="places">${sorted.map(row).join('')}</ul>
${missing.length ? `<section><h2>공공자료에서 찾지 못한 이름</h2><p class="note">이름이 다르게 등록됐거나 병원이 아닌 앱·사이트일 수 있습니다.</p><ul class="names">${missing.map((x) => `<li>${esc(x.name)}</li>`).join('')}</ul></section>` : ''}`,
  });
}

export function aboutPage(ctx) {
  return layout(ctx, {
    path: 'about/', title: `자료 안내 | ${TITLE}`, description: '진료 시간과 병원 정보를 어디서 가져오고 어떻게 보여 주는지 설명합니다.',
    body: `<article class="prose"><h1>자료 안내</h1>
<h2>소아과</h2><p>국립중앙의료원의 <a href="https://www.data.go.kr/data/15000736/openapi.do" ${newTab}>전국 병·의원 찾기 자료</a>에서 소아청소년과를 진료한다고 등록된 병·의원과 달빛어린이병원의 요일별, 공휴일 진료 시간을 가져옵니다. 이름에 소아·아동·어린이가 있는 곳을 먼저 보여 드리고, 내과나 가정의학과처럼 함께 보는 곳은 따로 모읍니다. 치과·한의원·정형외과 등은 뺍니다. 점심시간과 접수 마감 시각은 자료에 없습니다.</p>
<h2>동물병원</h2><p>행정안전부의 <a href="https://www.data.go.kr/data/15154952/openapi.do" ${newTab}>동물병원 인허가 자료</a>에서 영업 중인 곳만 가져옵니다. 이 자료에는 여는 시간이 없습니다. 병원 이름이나 AI가 말한 이름에 ‘24시’가 있으면 먼저 보여 드리지만, 밤에 진료한다는 보장은 아닙니다. 휴대전화 번호로 등록된 곳은 번호를 싣지 않습니다.</p>
<h2>AI가 말한 병원</h2><p><a href="https://www.genrank.com/ko-kr/methodology" ${newTab}>GenRank.com</a>이 매주 여러 AI에 “분당 소아과 추천해 줘”처럼 묻고 모은 답에서 이름만 받아 공공자료의 병원과 맞춥니다. AI가 많이 말했다는 뜻이며 진료를 잘한다는 뜻이 아닙니다. ‘몇 곳이 말했는지’는 이 앱이 센 값입니다.</p>
<h2>거리와 위치</h2><p>거리는 직선거리입니다. 위치는 이 기기 안에서만 쓰며 저장하거나 보내지 않습니다. 내 둘레의 병원 자료를 내려받을 때 가로세로 약 25km 단위의 구역 번호만 요청합니다. 막내 이름과 단골 병원도 이 기기에만 저장됩니다.</p>
<h2>다른 공식 창구</h2><p>응급실과 휴일 병원은 <a href="https://www.e-gen.or.kr" ${newTab}>응급의료포털</a>과 119에서도 안내합니다.</p></article>`,
  });
}

export const notFoundPage = (ctx) => layout(ctx, { path: null, noindex: true, title: `화면을 찾지 못했습니다 | ${TITLE}`, description: '주소에 해당하는 화면이 없습니다.', body: `${SOS}<section><h1>이 주소에는 화면이 없습니다</h1><p><a class="plain" href="${esc(ctx.siteUrl || '/')}">병원 찾기로 가기</a></p></section>` });
