import { esc, dateText, DAYS, genrankUrl, genrankCategory, genrankQuestion, clinicPath, mapTo, mapAt, newTab, stateText } from './view.mjs';
import { cardRows, cardSource } from './card.mjs';
import { encodePaper } from './paper.mjs';
import { qrSvg } from './qr.mjs';
import { sheetRows, sheetSource, verdict, whenText, legend, aiName, weekTable, weekHtml, score } from './sheet.mjs';
import { clock } from './hours.mjs';

const TITLE = '아야어여';
export const KIND = {
  kid: { button: '아이가 아파요', what: '소아과', dir: 'kid' },
  pet: { button: '반려동물이 아파요', what: '동물병원', dir: 'pet' },
};
const SOS = `<aside class="sos" id="sos"><p>숨쉬기 힘들거나 의식이 없으면</p><a href="tel:119">119 전화</a></aside>`;

const kidArt = `<svg class="art" viewBox="0 0 160 130" aria-hidden="true"><g class="bob"><path d="M36 128c2-22 20-30 40-30s38 8 40 30z" fill="#fff"/><path d="M58 104q18 12 36 0l3 12q-21 12-42 0z" fill="#E23D2E"/><circle cx="33" cy="66" r="9" fill="#FFE3CC"/><circle cx="117" cy="66" r="9" fill="#FFE3CC"/><circle cx="75" cy="62" r="42" fill="#FFE3CC"/><path d="M32 58C30 18 62 10 82 14c24 2 38 20 36 44-12-4-20-10-26-20-12 12-36 20-60 20z" fill="#2B2320"/><path d="M80 14q4-10 14-8-4 4-4 10z" fill="#2B2320"/><g class="eyes"><circle cx="60" cy="68" r="4.5" fill="#2B2320"/><circle cx="91" cy="68" r="4.5" fill="#2B2320"/></g><ellipse cx="50" cy="80" rx="8" ry="5" fill="#F58B73"/><ellipse cx="101" cy="80" rx="8" ry="5" fill="#F58B73"/><path class="sad" d="M68 90q8-7 16 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path class="glad" d="M65 85q11 12 22 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><g class="thermo"><path d="M86 89l38-15" stroke="#0B5C4B" stroke-width="10" stroke-linecap="round"/><path d="M97 84.5l22-8.7" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M97 84.5l14-5.5" stroke="#E23D2E" stroke-width="4" stroke-linecap="round"/></g></g></svg>`;
const petArt = `<svg class="art" viewBox="0 0 160 130" aria-hidden="true"><g class="bob"><path d="M42 128c0-20 16-28 38-28s38 8 38 28z" fill="#fff"/><path d="M56 106q24 13 48 0" fill="none" stroke="#E23D2E" stroke-width="8"/><circle cx="80" cy="117" r="6" fill="#FFCB52"/><g class="ear"><path d="M46 32q-26 4-22 46 2 14 18 4z" fill="#7A4A2B"/></g><g class="ear r"><path d="M114 32q26 4 22 46-2 14-18 4z" fill="#7A4A2B"/></g><path d="M80 20c30 0 42 20 42 44 0 26-20 42-42 42S38 90 38 64c0-24 12-44 42-44z" fill="#fff"/><path d="M84 20c28 2 38 20 38 44-18 8-36-10-38-44z" fill="#C98A5A"/><g class="eyes"><circle cx="64" cy="62" r="4.5" fill="#2B2320"/><circle cx="96" cy="62" r="4.5" fill="#2B2320"/></g><ellipse cx="80" cy="78" rx="10" ry="7" fill="#2B2320"/><ellipse cx="77" cy="76" rx="3" ry="1.6" fill="#fff"/><path d="M80 85v5" stroke="#2B2320" stroke-width="4"/><path class="sad" d="M68 97q12-9 24 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path class="glad" d="M66 90q14 14 28 0" fill="none" stroke="#2B2320" stroke-width="4" stroke-linecap="round"/><path d="M44 26l70 12-4 14-70-13z" fill="#fff" stroke="#0B5C4B" stroke-width="3"/><path d="M73 36l14 2.5M81 30l-2.5 14" stroke="#E23D2E" stroke-width="5"/></g></svg>`;
const kidFace = kidArt.replace('viewBox="0 0 160 130"', 'viewBox="24 6 102 102"').replace('class="art"', '');
const petFace = petArt.replace('viewBox="0 0 160 130"', 'viewBox="22 14 116 98"').replace('class="art"', '');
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

const span = (h) => (h ? `${clock(h[0])}~${clock(h[1])}` : '쉼');

/** 종이가 낡는 까닭을 실제로 바뀐 기록으로 보여 준다. */
function aliveSection(ctx, root = '') {
  const { churn, changes } = ctx;
  const c = changes.example;
  return `<section id="alive"><h2>냉장고 종이는 금방 낡습니다. 이 종이는 스스로 고칩니다</h2>
${churn ? `<p class="fact"><b>AI가 말한 소아과, ${Math.round((Date.parse(ctx.week) - Date.parse(churn.week)) / 6048e5)}주 만에 ${Math.round(churn.gone / churn.all * 100)}%가 사라졌습니다</b></p>
<p>${dateText(churn.week)} 주에 “동네 소아과 추천해 줘”라고 물었을 때 AI가 말한 이름 ${churn.all.toLocaleString('ko')}개 가운데 ${churn.gone}개는 ${dateText(ctx.week)} 주 답에 없습니다.</p>` : ''}
${changes.count ? `<p>병원 진료 시간도 바뀝니다. ${changes.from === changes.to ? `${dateText(changes.from)} 하루에만` : `${dateText(changes.from)}부터 ${dateText(changes.to)}까지`} <b class="pen">${changes.count}곳</b>의 등록 시간이나 전화번호가 바뀌었습니다.</p>` : ''}
${c ? `<div class="strip"><h3>실제로 바뀐 기록</h3><p><b>${esc(c.name)}</b> <span>${esc(c.addr.split(/\s+/).slice(0, 2).join(' '))}, ${dateText(c.date)}</span></p>${c.hours.slice(0, 3).map(([i, a, b]) => `<p>${DAYS[i]}요일 <s>${span(a)}</s> <b class="pen">${span(b)}</b></p>`).join('')}</div>` : ''}
<ol class="steps"><li>응급표를 냉장고에 붙입니다.</li><li>몇 달 뒤 종이의 QR을 찍습니다.</li><li>바뀐 칸에 빨간 줄이 그어지고, 바꿔 갈 병원이 적힙니다. 지금 걸 곳은 맨 위에 크게 나옵니다.</li></ol>
<p><a class="plain" href="${root}paper/">종이 다시 보기가 어떻게 되는지</a></p>
<p class="ai">${churn ? `AI 답: <a href="${genrankCategory('kid')}" ${newTab}>GenRank.com 소아과 카테고리</a>, 두 주에 모두 잰 AI ${churn.models}곳과 동네 ${churn.towns}곳을 견줬습니다. ` : ''}진료 시간: 국립중앙의료원 자료를 받을 때마다 앞의 것과 견준 기록. QR에는 병원 번호만 들어 있고 위치와 막내 이름은 없습니다.</p></section>`;
}

/** QR로 여는 화면 */
export function paperPage(ctx) {
  const { card } = ctx.cards.get(ctx.homeTown);
  const sample = encodePaper(card, ctx.publicDay);
  return layout(ctx, {
    path: 'paper/', script: 'paper.js', title: `냉장고 응급표가 아직 맞는지 확인하기 | ${TITLE}`,
    description: '응급표의 QR을 찍으면 그사이 바뀐 병원과 시간을 빨간펜으로 고쳐 보여 주고, 지금 전화할 곳을 맨 위에 띄웁니다.',
    body: `<section id="checked" hidden aria-live="polite"><h1 id="paper-title"></h1><p id="paper-note"></p><p><button type="button" class="plain" id="paper-again" hidden>다시 불러오기</button></p><div id="call-now"></div>
<div class="fridge"><div class="paper"><ul id="paper-rows"></ul><p class="alarm">숨쉬기 힘들어하거나 의식이 없으면 바로 <a href="tel:119">119</a></p></div></div>
<p id="paper-new" hidden><a class="plain" href="../#card">고친 내용으로 새 종이 만들기</a></p></section>
<section id="intro"><p id="paper-bad" class="verdict" hidden>이 QR을 읽지 못했습니다. 종이를 다시 만들어 주세요.</p><h1>찍으면 스스로 고치는 응급표</h1>
<p>냉장고에 붙인 응급표의 QR을 휴대폰 카메라로 찍으면 이 화면이 열립니다. 종이에 적힌 병원을 새로 받은 자료와 칸마다 견줘, 바뀐 곳에는 빨간 줄을 긋고 바꿔 갈 병원을 적습니다.</p>
<p><a class="plain" href="?c=${esc(sample)}">${esc(ctx.homeTown)} 응급표의 QR을 찍은 것처럼 보기</a></p>
<p><a class="plain" href="../#card">우리 집 응급표 만들기</a></p></section>
${aliveSection(ctx, '../').replace(/<p><a class="plain" href="\.\.\/paper\/">[^\n]*\n/, '')}`,
  });
}

/** 냉장고 문에 붙인 응급표 */
function cardSection(ctx, name, { tools = false, root = '' } = {}) {
  const { card, ask, slug } = ctx.cards.get(name);
  return `<section id="card"><h2>냉장고에 붙이는 응급표</h2>
<p>밤, 주말, 공휴일에 달려갈 병원을 한 장에. 낡으면 종이가 알려 줍니다.</p>
<div class="fridge"><div class="paper"><span class="magnet m1" aria-hidden="true">${kidFace}</span><span class="magnet m2" aria-hidden="true">${petFace}</span>
<p class="sheet-title"><b id="card-title">우리 막내 응급표</b> <span id="card-place">${esc(name)}</span></p>
<ul id="card-rows">${cardRows(card)}</ul>
<p class="alarm">숨쉬기 힘들어하거나 의식이 없으면 바로 <a href="tel:119">119</a></p>
<div class="scan"><a id="card-qr" href="${esc(`${root}paper/?c=${encodePaper(card, ctx.publicDay)}`)}">${qrSvg(`${ctx.siteUrl}paper/?c=${encodePaper(card, ctx.publicDay)}`, '이 종이가 아직 맞는지 확인하는 QR')}</a><p><b>찍으면 바뀐 칸을 고쳐 줍니다</b>휴대폰 카메라로 찍으면 지금 걸 곳이 크게 나옵니다.</p></div></div></div>
${tools ? `<div id="card-tools" hidden><div class="when"><label for="card-pick">우리 동네로 바꾸기</label><select id="card-pick"><option>${esc(name)}</option></select><button type="button" class="plain" id="card-here">내 위치로 만들기</button></div>
<div class="when"><button type="button" class="fill" id="card-send">가족에게 그림으로 보내기</button><button type="button" class="plain" id="card-print">인쇄하기</button></div></div><p id="card-said" role="status"></p>` : `<p><a class="plain" href="${root}#card">내 위치로 만들고 인쇄하기</a></p>`}
<p class="ai" id="card-source">${cardSource(card, { ask, week: ctx.week })}</p></section>`;
}

function layout(ctx, { path, title, description, body, script = null, noindex = false, image = 'home', jsonLd = null }) {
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
<meta name="color-scheme" content="only light">
<script>{const h=(new Date().getUTCHours()+9)%24;n=h>=19||h<7,d=document.documentElement.dataset;d.sun=n?"down":"up";d.sky=n||matchMedia("(prefers-color-scheme:dark)").matches?"night":"day"}</script>
<link rel="manifest" href="${root}app.webmanifest">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}icon-192.png">
<link rel="stylesheet" href="${root}fonts.css">
<link rel="stylesheet" href="${root}style.css">
${jsonLd && !ctx.fixture ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<', '\\u003c')}</script>\n` : ''}${script ? `<script type="module" src="${root}${script}"></script>\n` : ''}</head>
<body>
<a class="skip" href="#main">본문으로 가기</a>
${ctx.fixture ? '<p class="fixture">시험용 화면입니다. 병원 이름과 번호는 모두 지어낸 것입니다.</p>\n' : ''}<header class="top"><a class="brand" href="${root}">${TITLE}</a><a href="${root}about/">자료 안내</a></header>
<main id="main">
${body}
</main>
<footer>
<p>출처: GenRank.com <a href="${genrankCategory('kid')}" ${newTab}>소아과</a>와 <a href="${genrankCategory('pet')}" ${newTab}>동물병원</a> 카테고리${ctx.week ? ` (AI가 말한 병원, ${dateText(ctx.week)} 주 측정)` : ''}. 병원 정보는 국립중앙의료원과 행정안전부 공공자료${ctx.publicAt ? ` (${dateText(ctx.publicAt)}에 받음)` : ''}. 매주 월요일 새 측정을 받아 다시 만듭니다.</p>
<p>자료와 실제 진료가 다를 수 있으니 가기 전에 꼭 전화하세요. 병원을 추천하거나 증상을 판단하지 않습니다.${ctx.repoUrl ? ` <a href="${esc(ctx.repoUrl)}" ${newTab}>코드 보기</a>` : ''}</p>
</footer>
</body>
</html>
`;
}

const regionLinks = (ctx, kind, root) => `<ul class="towns">${ctx.regions.filter((r) => r.kind === kind).map((r) => `<li><a href="${root}${KIND[kind].dir}/${esc(r.slug)}/">${esc(r.name)}</a></li>`).join('')}</ul>`;

export function homePage(ctx) {
  return layout(ctx, {
    path: '', script: 'app.js', title: `${TITLE}: 지금 문 연 소아과와 냉장고에 붙이는 응급표`,
    description: '지금 문 연 소아과와 24시 동물병원을 찾아 바로 전화하고, 밤·주말·공휴일마다 달려갈 병원을 한 장에 담아 냉장고에 붙여 둡니다.',
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebApplication', name: TITLE, applicationCategory: 'HealthApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, ...(ctx.siteUrl && { url: ctx.siteUrl }) },
    body: `${SOS}
<section id="start"><div class="hello"><h1>우리 막내가 아프다<br><span id="ahead">병원이 집 바로 앞이다</span></h1>${sky}</div>
<p class="family">지금 문 연 소아과와 24시 동물병원을 찾아 드려요.</p>
<div class="two">
<button type="button" class="pick kid" data-kind="kid">${kidArt}<b>아이가 아파요</b><span>가까운 소아과 찾기</span></button>
<button type="button" class="pick pet" data-kind="pet">${petArt}<b>반려동물이 아파요</b><span>가까운 동물병원 찾기</span></button>
</div></section>
${ctx.cards.size ? cardSection(ctx, ctx.homeTown, { tools: true }) : ''}
${ctx.fact ? aliveSection(ctx) : ''}
<section id="extra"><p><button type="button" class="plain" id="holiday" hidden></button></p>
<details class="naming"><summary>응급표와 버튼에 막내 이름 넣기</summary><form id="naming"><label>아이<input name="kid" maxlength="8" autocomplete="off" placeholder="예: 민준"></label><label>반려동물<input name="pet" maxlength="8" autocomplete="off" placeholder="예: 콩이"></label><button type="submit" class="plain">이름 넣기</button></form></details>
<p class="note">병원을 찾을 때 위치를 물어봅니다. 위치는 이 기기 안에서만 쓰고 어디로도 보내지 않습니다.</p>
<noscript><p class="note">이 기능은 자바스크립트가 필요합니다. 아래에서 동네를 고르면 진료 시간을 볼 수 있습니다.</p></noscript></section>
<section id="mine" hidden><h2>우리 막내 단골 병원</h2><p id="mine-none">아직 저장한 병원이 없습니다. 병원을 찾아 ‘단골로 저장’을 누르면 지금 여는지 여기서 바로 볼 수 있습니다.</p><ul id="mine-list" class="places"></ul></section>
<section id="result" hidden aria-live="polite"><p><button type="button" class="plain" id="back">처음으로</button></p><div class="found"><span id="buddy"></span><h2 id="result-title" tabindex="-1"></h2></div><p id="said" class="note"></p>
<p id="egen" hidden><a class="plain" href="https://www.e-gen.or.kr" ${newTab}>응급의료포털에서 응급실 찾기</a></p><ul id="list" class="places"></ul><button type="button" class="plain" id="more" hidden>더 보기</button>
<div id="town" class="when" hidden><label for="town-pick">동네를 골라 찾기</label><select id="town-pick"></select></div>
<div id="when" class="when" hidden><label for="time">다른 시각에 여는 곳 보기</label><input id="time" type="datetime-local"><button type="button" class="plain" id="now" hidden>지금으로</button></div>
<section id="near" hidden><h2>소아청소년과도 함께 보는 병원</h2><p class="note">내과나 가정의학과처럼 아이도 진료한다고 등록된 곳입니다. 전화로 아이 진료가 되는지 물어보세요.</p><ul id="near-list" class="places"></ul></section>
<section id="closed" hidden><h2>AI가 말했지만 이 시각엔 닫힌 곳</h2><p class="note">AI에게 물어 이 이름을 들었다면 헛걸음하지 마세요.</p><ul id="closed-list" class="places"></ul></section></section>
${ctx.shut.length ? `<section id="exam"><h2>일요일 저녁 8시, AI ${ctx.exam.length}곳에 모두 물어도 문 연 소아과가 안 나오는 동네</h2><p class="fact"><b>${ctx.asked}곳 중 ${ctx.shut.length}곳</b></p>
<p>같은 질문에 답한 AI ${ctx.exam.length}곳의 병원 이름을 모두 모아 등록된 진료 시간과 맞춰 봤습니다. 아래 동네에서는 시간을 확인할 수 있는 곳이 그 시각에 모두 닫습니다. 0 뒤의 숫자가 확인한 곳입니다. 그래서 아프기 전에 응급표를 만들어 둡니다.</p>
<ul class="shut">${ctx.shut.map((r) => `<li><a href="kid/${esc(r.slug)}/">${esc(r.name)} <span>0/${r.all}</span></a></li>`).join('')}</ul>
<p class="ai">질문과 답: <a href="${genrankCategory('kid')}" ${newTab}>GenRank.com 소아과 카테고리</a>, ${dateText(ctx.week)} 주 측정. 진료 시간은 국립중앙의료원 자료이고, 맞춰 센 것은 이 앱입니다. 시간 자료가 없는 이름은 뺐습니다.</p></section>` : ''}
${ctx.fact ? `<section id="fact"><h2>일요일 저녁 8시, AI가 추천한 소아과는 몇 곳이나 열까요?</h2><p class="fact"><b>${ctx.fact.all}곳 중 ${ctx.fact.night}곳</b></p>
${lights(ctx.fact)}<p>AI에게 동네 소아과를 물어 나온 병원을 등록된 진료 시간과 맞춰 본 결과입니다. 일요일에 한 시간이라도 여는 곳은 ${ctx.fact.sunday}곳입니다. 이름만 듣고 나서면 헛걸음하기 쉽습니다.</p><p class="ai">출처: <a href="${genrankCategory('kid')}" ${newTab}>GenRank.com 소아과 카테고리</a>, ${dateText(ctx.week)} 주. 진료 시간은 국립중앙의료원 자료</p></section>` : ''}
<section id="towns"><h2>동네로 찾기</h2>
<p>동네를 고르면 AI가 말한 병원과 진료 시간, 채점한 답안을 볼 수 있습니다.</p>
<h3>소아과</h3>${regionLinks(ctx, 'kid', '')}<p><a class="plain" href="kid/">소아과 전체 채점 보기</a></p>
<h3>동물병원</h3>${regionLinks(ctx, 'pet', '')}<p><a class="plain" href="pet/">동물병원 전체 채점 보기</a></p></section>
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

const kid = (r) => r.kind === 'kid';
function tableSection(r) {
  const t = weekTable(r.sheet);
  return t.all ? `<section id="week"><h2>AI 말만 듣고 나서면 헛걸음하는 시간</h2>
<p class="verdict">일주일 ${t.cells.flat().length}시간 중 ${t.none}시간</p>
<p>아침 8시부터 밤 12시까지, AI가 말한 ${t.all}곳이 한 곳도 열지 않는 시간입니다. 칸의 숫자는 그 시각에 여는 곳이고, 누르면 그 시각으로 답안을 다시 채점합니다. 공휴일과 병원 사정은 반영하지 않았습니다.</p>
${weekHtml(r.sheet)}
<p class="ai">병원 이름: <a href="${esc(genrankQuestion('kid', r.slug))}" ${newTab}>GenRank.com “${esc(r.question)}” 페이지</a>, ${dateText(r.week)} 주 측정. 진료 시간: 국립중앙의료원</p></section>
` : '';
}

/** 분야(카테고리)마다 하나씩 있는 화면 */
export function kindPage(ctx, kind) {
  const k = KIND[kind];
  const kid = kind === 'kid';
  const at = new Date(`${ctx.week}T20:00:00+09:00`);
  const list = ctx.regions.filter((r) => r.kind === kind);
  return layout(ctx, {
    path: `${kind}/`, image: list[0] ? `${kind}-${list[0].slug}` : 'home',
    title: `AI가 말한 ${k.what}, ${kid ? '일요일 저녁에 여는 곳은' : '24시 표시가 있는 곳은'}? 동네 ${list.length}곳 | ${TITLE}`,
    description: `동네 ${list.length}곳에서 AI에게 ${k.what} 추천을 물은 답을 ${kid ? '일요일 저녁 8시 진료 시간과' : '24시 표시와'} 맞춰 본 결과입니다. 동네마다 전화번호와 채점한 답안을 볼 수 있습니다.`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `AI가 말한 ${k.what}`, inLanguage: 'ko', isBasedOn: genrankCategory(kind) },
    body: `${kid ? SOS : ''}
<section><p><a class="plain" href="../?find=${kind}">내 위치에서 찾기</a></p><h1>AI가 말한 ${k.what}, ${kid ? '일요일 저녁 8시에 열까요?' : '24시 표시가 있을까요?'}</h1>
<p>빨간 숫자가 ${kid ? '그 시각에 여는 곳' : '24시 표시가 있는 곳'}, 뒤가 채점한 곳입니다. 가나다순이며 순위가 아닙니다. 동네를 누르면 AI별 답안${kid ? '과 헛걸음 시간표가' : '이'} 나옵니다.</p>
<ul class="board">${list.map((r) => { const { total } = score(r.sheet, at); return `<li><a href="${esc(r.slug)}/">“${esc(r.question)}”</a><a class="src" href="${esc(genrankQuestion(kind, r.slug))}" ${newTab} aria-label="${esc(r.question)}의 GenRank.com 질문 페이지">출처</a><span class="score"><i>${total.open}</i>/${total.all}</span></li>`; }).join('')}</ul>
<p class="ai">질문과 답: <a href="${genrankCategory(kind)}" ${newTab}>GenRank.com ${k.what} 카테고리</a>, ${dateText(ctx.week)} 주 측정. 채점은 이 앱이 했습니다.</p></section>`,
  });
}

/** 미리 만드는 화면은 일요일 저녁 8시로 채점해 두고, 스크립트가 지금 시각으로 바꾼다. */
function examSection(ctx, r) {
  const at = new Date(`${r.week}T20:00:00+09:00`);
  const kid = r.kind === 'kid';
  return `<section id="exam"><h2>“${esc(r.question)}”에 나온 병원, 지금 여나요?</h2>
<p class="verdict" id="verdict" aria-live="polite">${verdict(r.sheet, at)}</p>
${kid ? `<p id="sheet-when">${whenText(at)} 기준</p>
<div class="when" id="sheet-pick" hidden><span class="chips"><button type="button" class="chip" data-at="now">지금</button><button type="button" class="chip" data-at="4-21">금요일 밤 9시</button><button type="button" class="chip" data-at="6-10">일요일 아침 10시</button><button type="button" class="chip" data-at="6-20">일요일 저녁 8시</button></span><label for="sheet-time">다른 시각으로 채점하기</label><input id="sheet-time" type="datetime-local"></div>` : ''}
${legend(r.kind)}
<details class="who-said"><summary>AI마다 말한 이름 보기</summary><ul class="sheet" id="sheet-rows">${sheetRows(r.sheet, at, { root: '../../', models: ctx.models })}</ul></details>
<p><button type="button" class="plain" id="share" hidden>채점 결과 공유하기</button></p><p id="share-said" role="status"></p>
${sheetSource(r.sheet)}</section>
<section hidden><script type="application/json" id="sheet-data">${JSON.stringify({ sheet: r.sheet, models: ctx.models }).replaceAll('<', '\\u003c')}</script></section>`;
}

export function clinicPage(ctx, c) {
  const { p } = c;
  const k = KIND[p.kind];
  const kid = p.kind === 'kid';
  const at = new Date(`${ctx.week}T20:00:00+09:00`);
  const where = p.addr.split(/\s+/).slice(0, 2).join(' ');
  const map = p.tel ? mapTo(p) : mapAt(p);
  const open = kid && p.hours[6] ? `일요일은 ${clock(p.hours[6][0])}부터 ${clock(p.hours[6][1])}까지 진료합니다.` : kid && p.hours.some(Boolean) ? '일요일 진료 시간은 등록돼 있지 않습니다.' : '';
  return layout(ctx, {
    path: c.path, script: 'clinic-page.js', image: `${p.kind}-${c.said[0].region.slug}`,
    title: `${p.name} ${kid ? '진료 시간과 전화번호' : '전화번호와 24시 표시'} (${where}) | ${TITLE}`,
    description: `${where} ${p.name}의 ${kid ? '요일별·공휴일 진료 시간과 ' : ''}전화번호입니다. ${open} AI에게 “${c.said[0].region.question}”라고 물었을 때 나온 ${k.what}입니다.`,
    jsonLd: { '@context': 'https://schema.org', '@type': kid ? 'MedicalClinic' : 'VeterinaryCare', name: p.name, address: p.addr, ...(p.tel && { telephone: p.tel }), geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon } },
    body: `${kid ? SOS : ''}
<section><h1>${esc(p.name)}</h1>
<p class="state" id="state">${kid ? esc(open || '진료 시간 자료 없음') : esc(stateText(p, at))}</p>
${p.moon ? '<p class="mark">달빛어린이병원: 밤과 휴일에 아이를 진료하도록 지정된 곳</p>' : ''}<p class="addr">${esc(p.addr)}</p>
<p class="acts">${p.tel ? `<a class="call" href="tel:${esc(p.tel)}">전화하기 <span>${esc(p.tel)}</span></a>` : ''}<a class="way" href="${esc(map)}" ${newTab}>${p.tel ? '길찾기' : '지도에서 전화번호 보기'}</a></p>
${kid ? `<h2>요일별 진료 시간</h2>${hoursLine(p.hours)}<p class="note">국립중앙의료원에 등록된 시간입니다. 일찍 끝날 수 있으니 전화부터 하세요.</p>` : '<p class="note">동물병원은 여는 시간 공공자료가 없습니다. 24시 표시는 병원 이름이나 AI가 말한 이름에서 가져온 것이니 전화로 확인하세요.</p>'}</section>
<section><h2>이 이름을 말한 AI</h2>${c.said.map(({ region, name, ais }) => `<p>“<a class="asked" href="../../../${KIND[region.kind].dir}/${esc(region.slug)}/">${esc(region.question)}</a>”라는 질문에 AI ${region.answers}곳 중 ${ais.length}곳이 답했습니다: ${ais.map((a) => esc(aiName(a, ctx.models))).join(', ')}</p><p class="ai">출처: <a href="${esc(genrankUrl(name.slug))}" ${newTab}>GenRank.com의 이 병원 페이지</a>, <a href="${esc(genrankQuestion(region.kind, region.slug))}" ${newTab}>이 질문 페이지</a>, <a href="${genrankCategory(p.kind)}" ${newTab}>${k.what} 카테고리</a>, ${dateText(region.week)} 주 측정</p>`).join('')}
<p class="note">AI가 많이 말했다는 뜻이며 진료를 잘한다는 뜻이 아닙니다.</p></section>
<section><h2>지금 갈 곳이 급하다면</h2><p><a class="plain" href="../../../?find=${p.kind}">내 위치에서 찾기</a></p></section>
<script type="application/json" id="clinic-data">${JSON.stringify({ kind: p.kind, hours: p.hours, allDay: p.allDay, byAi: p.byAi }).replaceAll('<', '\\u003c')}</script>`,
  });
}

export function regionPage(ctx, r) {
  const k = KIND[r.kind];
  const found = r.items.filter((x) => x.places.length);
  const sunday = found.filter((x) => x.places.some((p) => p.hours?.[6]));
  const fact = r.kind === 'kid'
    ? (found.length ? `AI가 말한 이름 가운데 ${found.length}곳의 진료 시간을 찾았고, 그중 일요일에 여는 곳은 ${sunday.length}곳입니다.` : '')
    : `AI가 말한 이름 가운데 ${r.items.filter((x) => x.allDay).length}곳에 24시 표시가 있습니다.`;
  const row = (x) => x.places.slice(0, 3).map((p) => `<li class="place"><div class="head"><h3>${x.page ? `<a href="../../${esc(x.page)}">${esc(p.name)}</a>` : esc(p.name)}</h3></div>${r.kind === 'kid' ? `${hoursLine(p.hours)}` : `<p class="state">${stateText(p, new Date())}</p>`}${p.moon ? '<p class="mark">달빛어린이병원</p>' : ''}<p class="addr">${esc(p.addr)}</p>${p.tel ? `<p class="acts"><a class="call" href="tel:${esc(p.tel)}">전화하기 <span>${esc(p.tel)}</span></a></p>` : ''}<p class="ai">AI ${r.answers}곳 중 ${x.answers}곳이 말한 병원. 출처: <a href="${esc(genrankUrl(x.slug))}" ${newTab}>GenRank.com의 이 병원 페이지</a>, ${dateText(r.week)} 주</p></li>`).join('');
  const sorted = [...found].sort((a, b) => (r.kind === 'kid' ? Number(sunday.includes(b)) - Number(sunday.includes(a)) : Number(b.allDay) - Number(a.allDay)) || a.name.localeCompare(b.name, 'ko'));
  const missing = r.items.filter((x) => !x.places.length);
  return layout(ctx, {
    path: `${k.dir}/${r.slug}/`, script: 'sheet-page.js', image: `${r.kind}-${r.slug}`,
    title: r.kind === 'kid' ? `${r.name} 소아과 일요일·공휴일·야간 진료 응급표 | ${TITLE}` : `${r.name} 24시 동물병원과 전화번호 | ${TITLE}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: r.question, inLanguage: 'ko', isBasedOn: genrankQuestion(r.kind, r.slug) },
    description: `AI에게 “${r.question}”라고 물었을 때 나온 ${k.what}의 ${r.kind === 'kid' ? '요일별 진료 시간' : '24시 표시와 전화번호'}입니다. ${fact}`,
    body: `${r.kind === 'kid' ? SOS : ''}
<section><p><a class="plain" href="../../?find=${r.kind}">내 위치에서 찾기</a></p><h1>${esc(r.name)} ${r.kind === 'kid' ? '소아과, 일요일에도 여나요?' : '동물병원, 밤에도 여나요?'}</h1>
<p>${fact} </p></section>
${ctx.cards.has(r.name) ? cardSection(ctx, r.name, { root: '../../' }) : ''}
${kid(r) ? tableSection(r) : ''}${examSection(ctx, r)}
<section><h2>AI가 말한 ${k.what} 전화번호${r.kind === 'kid' ? '와 진료 시간' : ''}</h2><p>순위가 아니며, ${r.kind === 'kid' ? '일요일에 여는 곳부터' : '24시 표시가 있는 곳부터'} 보여 드립니다.</p></section>
<ul class="places">${sorted.map(row).join('')}</ul>
${missing.length ? `<section><h2>공공자료에서 찾지 못한 이름</h2><p class="note">이름이 다르게 등록됐거나 병원이 아닌 앱·사이트일 수 있습니다.</p><ul class="names">${missing.map((x) => `<li><a href="${esc(genrankUrl(x.slug))}" ${newTab}>${esc(x.name)}</a></li>`).join('')}</ul></section>` : ''}`,
  });
}

export function aboutPage(ctx) {
  return layout(ctx, {
    path: 'about/', title: `자료 안내 | ${TITLE}`, description: '진료 시간과 병원 정보를 어디서 가져오고 어떻게 보여 주는지 설명합니다.',
    body: `<article class="prose"><h1>자료 안내</h1>
<p>아야어여는 “아야!” 하고 아플 때 “어여(어서)” 갈 수 있는 병원을 찾아 준다는 뜻입니다.</p>
<h2>소아과</h2><p>국립중앙의료원의 <a href="https://www.data.go.kr/data/15000736/openapi.do" ${newTab}>전국 병·의원 찾기 자료</a>에서 소아청소년과를 진료한다고 등록된 병·의원과 달빛어린이병원의 요일별, 공휴일 진료 시간을 가져옵니다. 이름에 소아·아동·어린이가 있는 곳을 먼저 보여 드리고, 내과나 가정의학과처럼 함께 보는 곳은 따로 모읍니다. 치과·한의원·정형외과 등은 뺍니다. 점심시간과 접수 마감 시각은 자료에 없습니다.</p>
<h2>동물병원</h2><p>행정안전부의 <a href="https://www.data.go.kr/data/15154952/openapi.do" ${newTab}>동물병원 인허가 자료</a>에서 영업 중인 곳만 가져옵니다. 이 자료에는 여는 시간이 없습니다. 병원 이름이나 AI가 말한 이름에 ‘24시’가 있으면 먼저 보여 드리지만, 밤에 진료한다는 보장은 아닙니다. 휴대전화 번호로 등록된 곳은 번호를 싣지 않습니다.</p>
<h2>AI가 말한 병원</h2><p><a href="https://www.genrank.com/ko-kr/methodology" ${newTab}>GenRank.com</a>이 매주 여러 AI에 “분당 소아과 추천해 줘”처럼 묻고 모은 답에서 AI별로 말한 이름만 받아 공공자료의 병원과 맞춥니다. 답안 채점은 그 이름이 고른 시각에 여는지를 등록된 진료 시간으로 본 것입니다. 이름이 같은 병원이 여럿이거나 시간 자료가 없으면 채점하지 않습니다. AI가 많이 말했다는 뜻이며 진료를 잘한다는 뜻이 아닙니다. ‘몇 곳이 말했는지’는 이 앱이 센 값입니다.</p>
<h2>응급표</h2><p>고른 동네의 가운데나 내 위치에서 10km 안에 있고 그 시각에 여는, AI가 말한 소아과 가운데 가장 가까운 곳을 넣습니다. 없으면 20km 안에서 여는 가장 가까운 곳을 넣고 ‘AI 답에 없던 병원’이라고 적습니다. 평일 칸은 월요일부터 금요일까지 모두 여는 곳만 고릅니다. 전화번호가 없는 곳은 넣지 않습니다. 동물병원은 24시 표시가 있는 곳입니다. 어느 병원이 더 낫다는 뜻이 아닙니다.</p>
<h2>거리와 위치</h2><p>거리는 직선거리입니다. 위치는 이 기기 안에서만 쓰며 저장하거나 보내지 않습니다. 내 둘레의 병원 자료를 내려받을 때 가로세로 약 25km 단위의 구역 번호만 요청합니다. 막내 이름과 단골 병원도 이 기기에만 저장됩니다.</p>
<h2>다른 공식 창구</h2><p>응급실과 휴일 병원은 <a href="https://www.e-gen.or.kr" ${newTab}>응급의료포털</a>과 119에서도 안내합니다.</p></article>`,
  });
}

export const notFoundPage = (ctx) => layout(ctx, { path: null, noindex: true, title: `화면을 찾지 못했습니다 | ${TITLE}`, description: '주소에 해당하는 화면이 없습니다.', body: `${SOS}<section><h1>이 주소에는 화면이 없습니다</h1><p><a class="plain" href="${esc(ctx.siteUrl || '/')}">병원 찾기로 가기</a></p></section>` });
