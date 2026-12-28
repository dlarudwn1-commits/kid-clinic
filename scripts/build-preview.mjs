// 배포 전에 비공개로 눌러 볼 수 있는 작은 묶음(dist-preview)을 만든다. 병원 자료를 두 파일로 합친다.
import { readFile, readdir, writeFile, mkdir, rm, cp } from 'node:fs/promises';
const out = 'dist-preview';
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/data`, { recursive: true });
await cp('dist/lib', `${out}/lib`, { recursive: true });
await cp('dist/data/info.json', `${out}/data/info.json`);
for (const f of ['icon.svg', 'style.css']) await cp(`dist/${f}`, `${out}/${f}`);
for (const kind of ['kid', 'pet']) {
  const cells = await Promise.all((await readdir(`dist/data/${kind}`)).map(async (f) => JSON.stringify([f.slice(0, -5), JSON.parse(await readFile(`dist/data/${kind}/${f}`, 'utf8'))])));
  await writeFile(`${out}/data/${kind}.json`, `[\n${cells.join(',\n')}\n]\n`);
}
const app = await readFile('dist/app.js', 'utf8');
const loader = `const packs = {};
const load = async (path) => {
  const m = path.match(/^data\\/(kid|pet)\\/(.+)\\.json$/);
  if (!m) return fetchJson(path);
  packs[m[1]] ??= fetchJson(\`data/\${m[1]}.json\`).then((rows) => new Map(rows));
  return (await packs[m[1]]).get(m[2]) ?? [];
};
`;
if (!app.includes('const load = async (path) => {')) throw new Error('app.js의 load를 찾지 못했습니다.');
await writeFile(`${out}/app.js`, app.replace('const load = async (path) => {', 'const fetchJson = async (path) => {').replace("function locate() {", `${loader}\nfunction locate() {`));
let html = await readFile('dist/index.html', 'utf8');
html = html.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, '').replace(/<meta (property|name)="(og|twitter):[^>]*>\n/g, '')
  .replace('<link rel="stylesheet" href="./fonts.css">', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600&family=Jua&display=swap">')
  .replace(/<section id="towns">[\s\S]*?<\/section>/, '<section id="towns" hidden><h2>동네로 찾기</h2><p>정식 앱에서는 여기에 112개 지역의 병원 화면이 이어집니다. 시험 화면에서는 ‘찾기’에서 동네를 골라 주세요.</p></section>').replace(/<a href="\.\/about\/">자료 안내<\/a>/, '').replace(', viewport-fit=cover', '')
  .replace('</title>', '</title>\n<meta name="claude:search" content="지금 문 연 가까운 소아과와 24시 표시 동물병원을 찾는 앱의 시험 화면. 큰 버튼 두 개 중 하나를 누르고 동네를 고르면 거리, 끝나는 시각, 전화번호가 나온다. 병원 찾기, 달빛어린이병원.">')
  .replace('<header class="top">', '<p class="fixture">시험 화면입니다. 여기서는 위치 대신 동네를 골라 찾습니다. 병원 자료는 실제 자료입니다.</p>\n<header class="top">');
await writeFile(`${out}/index.html`, html);
