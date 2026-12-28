// 공유 그림(1200×630)
import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const dir = 'node_modules/@fontsource/jua/files';
const fonts = await Promise.all([['Jua', 'jua-korean-400-normal.woff'], ['JuaLatin', 'jua-latin-400-normal.woff']].map(async ([name, f]) => ({ name, data: await readFile(`${dir}/${f}`), weight: 400, style: 'normal' })));
const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export async function ogImage({ lines, note, pet = false }) {
  const tree = box({ width: 1200, height: 630, boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', background: pet ? '#A9DCF2' : '#FFCB52', color: '#16241F', padding: '70px 76px', fontFamily: 'Jua, JuaLatin' }, [
    box({ flexDirection: 'column', fontSize: 112, lineHeight: 1.2 }, lines.map((l) => box({}, l))),
    box({ alignSelf: 'flex-start', background: '#0B5C4B', color: '#fff', fontSize: 48, padding: '20px 36px', borderRadius: 30 }, '가까운 곳 찾아 바로 전화'),
    box({ fontSize: 32 }, note),
  ]);
  return new Resvg(await satori(tree, { width: 1200, height: 630, fonts }), { font: { loadSystemFonts: false } }).render().asPng();
}
