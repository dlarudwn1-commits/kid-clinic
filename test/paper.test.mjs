import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCard } from '../src/card.mjs';
import { encodePaper, decodePaper, checkPaper, paperRows, changed, callNow } from '../src/paper.mjs';
import { diffRows, keepRecent } from '../src/changes.mjs';

const long = Array(8).fill([540, 1380]);
const kid = (id, km, hours, more = {}) => ({ kind: 'kid', id, name: `병원${id}`, km, hours, main: true, tel: '02-000-1234', lat: 37.5, lon: 127, addr: '', ai: ['가-x', 3, 6], unsaid: null, ...more });
const pet = { kind: 'pet', id: '300000001019950002', name: '24시 가상', km: 1, tel: '02-000-9999', lat: 37.5, lon: 127, addr: '', allDay: true, ai: null, unsaid: null };
const card = makeCard([kid('A1100001', 1, long)], [pet]);
const code = encodePaper(card, '2026-12-28');

test('QR 주소에는 병원 번호와 시각만 들어가고 그대로 읽힌다', () => {
  assert.match(code, /^[\w.,~-]+$/);
  assert.ok(code.length < 220);
  const p = decodePaper(code);
  assert.equal(p.made, '2026-12-28');
  assert.deepEqual(p.clinics.map((c) => c.id), ['A1100001', '300000001019950002']);
  assert.equal(p.slots[0].until, 1380);
});

test('모양이 다른 QR은 버린다', () => {
  for (const bad of [null, '', '1~261228~<img>~x', `${code}9-1`, '1~261228~~0-1,x,x,x,x,x', code.replace('1~', '2~')]) assert.equal(decodePaper(bad), null, String(bad));
});

test('바뀐 칸만 고친다: 그대로, 시각, 닫힘, 사라짐, 번호', () => {
  const p = decodePaper(code);
  const see = (k, others = []) => checkPaper(p, [k, pet], (kind) => (kind === 'kid' ? [k, ...others].filter(Boolean) : [pet]));
  assert.equal(changed(see(kid('A1100001', 1, long))), 0);
  const early = [...long]; early[6] = [540, 780];
  const rows = see(kid('A1100001', 1, early), [kid('B', 3, long)]);
  assert.deepEqual(rows.map((r) => r.state), ['same', 'same', 'time', 'closed', 'same', 'same']);
  assert.equal(rows[3].fix.p.id, 'B');
  assert.match(paperRows(rows), /<s>병원A1100001<\/s>[\s\S]*병원B/);
  assert.equal(see(null, [kid('B', 3, long)])[0].state, 'gone');
  const tel = see(kid('A1100001', 1, long, { tel: '02-000-5678' }));
  assert.equal(tel[0].telWas, '1234');
  assert.equal(changed(tel), 5);
});

test('종이에 적힌 곳 가운데 지금 여는 곳을 고른다', () => {
  const k = kid('A1100001', 1, long);
  assert.equal(callNow([k, pet], new Date('2026-12-28T20:00:00+09:00')).kid.id, 'A1100001');
  const late = callNow([k, pet], new Date('2026-12-28T03:00:00+09:00'));
  assert.equal(late.kid, null);
  assert.equal(late.pet.id, pet.id);
});

test('자료가 바뀐 곳을 적고 60일이 지나면 지운다', () => {
  const row = (tel, h) => ['A1', '가', tel, 1, 1, '주소', h];
  const d = diffRows([row('1', [[1, 2]])], [row('2', [null])], '2026-12-28');
  assert.deepEqual(d[0].hours, [[0, [1, 2], null]]);
  assert.deepEqual(d[0].tel, ['1', '2']);
  assert.equal(diffRows([row(null, [null])], [row('2', [null])], '2026-12-28').length, 0);
  assert.equal(keepRecent([{ date: '2026-10-01' }, { date: '2026-12-28' }], '2026-12-29').length, 1);
});
