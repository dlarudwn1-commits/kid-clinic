import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCard, cardRows, cardSource } from '../src/card.mjs';

const day = [540, 1080], long = [540, 1380];
const kid = (name, km, hours, more = {}) => ({ kind: 'kid', id: name, name, km, hours, main: true, tel: '02-000-0000', lat: 37, lon: 127, addr: '', ai: null, unsaid: null, ...more });
const said = { ai: ['가-x', 3, 6] };

test('그 시각에 여는, AI가 말한 가까운 곳을 먼저 넣는다', () => {
  const c = makeCard([kid('낮에만', 0.5, Array(8).fill(day), said), kid('가까운데 말 안 함', 1, Array(8).fill(long)), kid('말함', 5, Array(8).fill(long), said)], []);
  const names = c.rows.map((r) => r.p?.name ?? null);
  assert.deepEqual(names, ['말함', '낮에만', '낮에만', '말함', '낮에만', null]);
  assert.equal(c.said, 5);
});

test('평일 칸은 닷새 모두 여는 곳만, 끝나는 시각은 가장 이른 날로 적는다', () => {
  const some = [long, long, day, long, long, null, null, null];
  assert.equal(makeCard([kid('수요일 짧음', 1, some)], []).rows[0].p, null);
  const all = [long, [540, 1260], long, long, long, null, null, null];
  assert.equal(makeCard([kid('화요일 21시', 1, all)], []).rows[0].until, 1260);
});

test('전화번호가 없거나 멀면 넣지 않고, 빈 칸은 119로 잇는다', () => {
  const c = makeCard([kid('번호 없음', 1, Array(8).fill(long), { tel: null }), kid('멀다', 25, Array(8).fill(long))], []);
  assert.equal(c.filled, 0);
  assert.match(cardRows(c), /tel:119/);
});

test('병원은 GenRank의 병원 페이지로, 표는 질문 페이지로 잇는다', () => {
  const c = makeCard([kid('말함', 1, Array(8).fill(long), said)], []);
  assert.match(cardRows(c), /ko-kr\/e\/%EA%B0%80-x/);
  assert.match(cardSource(c, { ask: ['가상 소아과 추천해 줘', 'x'], week: '2026-12-27' }), /ko-kr\/q\/services-health-pediatrics--x.*2026년 12월 27일/);
  assert.match(cardSource(c, { ask: null, week: '2026-12-27' }), /아직 재지 않아/);
});
