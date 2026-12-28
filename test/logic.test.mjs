import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRange, status, clock, kst, dayIndex } from '../src/hours.mjs';
import { distance, cellsAround, cellOf, kmText } from '../src/geo.mjs';
import { lights } from '../src/pages.mjs';
import { match, core, isAllDay, isKidClinic, isOtherField } from '../src/names.mjs';

const at = (s) => new Date(`${s}+09:00`);
const week = (o) => Array.from({ length: 8 }, (_, i) => o[i] ?? null);

test('시간 값을 읽는다', () => {
  assert.deepEqual(parseRange('0900', '1830'), [540, 1110]);
  assert.deepEqual(parseRange('900', '1830'), [540, 1110]);
  assert.deepEqual(parseRange('1800', '0200'), [1080, 1560]);
  assert.deepEqual(parseRange('0000', '2400'), [0, 1440]);
  for (const [a, b] of [['', ''], ['0900', ''], ['0000', '0000'], ['9999', '1000'], [null, null]]) assert.equal(parseRange(a, b), null);
});

test('여는 시각에는 열리고 끝나는 시각에는 닫힌다', () => {
  const h = week({ 0: [540, 1110] }); // 월요일
  assert.equal(status(h, at('2026-12-28T08:59')).open, false);
  assert.equal(status(h, at('2026-12-28T09:00')).open, true);
  assert.equal(status(h, at('2026-12-28T18:29')).closesIn, 1);
  assert.equal(status(h, at('2026-12-28T18:30')).open, false);
  assert.equal(status(h, at('2026-12-27T10:00')).open, false); // 일요일
});

test('공휴일에는 요일이 아니라 공휴일 시간을 쓴다', () => {
  assert.equal(dayIndex(kst(at('2027-01-01T10:00'))), 7);
  assert.equal(status(week({ 4: [540, 1110] }), at('2027-01-01T10:00')).open, false);
  assert.equal(status(week({ 7: [540, 780] }), at('2027-01-01T10:00')).open, true);
});

test('자정을 넘기는 진료는 다음 날 새벽에도 열려 있다', () => {
  const h = week({ 5: [1080, 1560] }); // 토요일 18:00~다음 날 02:00
  assert.equal(status(h, at('2026-12-27T01:30')).open, true);
  assert.equal(status(h, at('2026-12-27T01:30')).closesIn, 30);
  assert.equal(status(h, at('2026-12-27T02:00')).open, false);
  assert.equal(clock(1560), '다음 날 02:00');
  assert.equal(clock(1440), '24:00');
});

test('거리를 재고 둘레 칸을 고른다', () => {
  const a = { lat: 37.5663, lon: 126.9779 }; const b = { lat: 37.4979, lon: 127.0276 }; // 서울시청, 강남역
  assert.ok(Math.abs(distance(a, b) - 8.8) < 0.3);
  assert.equal(cellsAround(a).length, 9);
  assert.ok(cellsAround(a).includes(cellOf(b)));
  assert.equal(kmText(0.04), '100m'); assert.equal(kmText(1.234), '1.2km'); assert.equal(kmText(12.6), '13km'); assert.equal(kmText(0.97), '1.0km');
});

// 아래 병원 이름은 시험을 위해 지어낸 것이다.
const C = (...n) => n.map((name) => ({ name }));
test('병원 이름을 맞춘다', () => {
  assert.equal(match('가상 소아청소년과', C('가상소아청소년과의원', '나무소아과의원'), 'kid').hits[0].name, '가상소아청소년과의원');
  assert.equal(match('24시 가상동물의료센터', C('가상동물의료센터'), 'pet').how, 'exact');
  assert.equal(match('견본24시가상동물메디컬센터', C('24시 가상동물병원'), 'pet', ['견본']).hits.length, 1);
  assert.equal(match('가상동물병원 견본점', C('가상동물병원'), 'pet', ['견본']).how, 'exact');
  assert.equal(match('가상동물병원 (견본구)', C('가상동물병원'), 'pet').how, 'exact');
});

test('일부만 겹치거나 공통 말뿐인 이름은 맞추지 않는다', () => {
  assert.equal(match('가상으뜸소아과의원', C('가상소아과의원'), 'kid').how, null);
  assert.equal(match('소아과의원', C('가상소아과의원'), 'kid').how, null);
  assert.equal(core('24시동물의료센터', 'pet'), '');
});

test('24시 표시를 읽는다', () => {
  for (const n of ['24시 가상동물병원', '가상24시동물의료센터']) assert.equal(isAllDay(n), true);
  for (const n of ['가상365의원', '가상동물병원', '124시장동물병원'.replace('24시', '')]) assert.equal(isAllDay(n), false);
});

test('법인 이름이 앞에 붙은 병원을 찾되, 여럿이면 정하지 않는다', () => {
  assert.equal(match('가상제일병원', C('견본의료재단가상제일병원'), 'kid').hits.length, 1);
  assert.equal(match('가상제일병원', C('견본의료재단가상제일병원', '나무의료재단가상제일병원'), 'kid').how, null);
});

test('이름부터 소아과인 곳과 다른 과를 가려낸다', () => {
  for (const n of ['가상소아청소년과의원', '가상아동병원', '가상어린이병원']) assert.equal(isKidClinic(n), true, n);
  assert.equal(isKidClinic('가상내과의원'), false);
  assert.equal(isOtherField('가상정형외과의원'), true);
  assert.equal(isOtherField('가상소아한의원'), false);
  assert.equal(isOtherField('가상가정의학과의원'), false);
});

test('점 그림의 켜진 점과 꺼진 점 수가 실제 숫자와 같다', () => {
  for (const [all, night] of [[858, 34], [2, 1], [1200, 0]]) {
    const [off, on] = [...lights({ all, night }).matchAll(/ d="([^"]*)"/g)].map((m) => (m[1].match(/M/g) ?? []).length);
    assert.deepEqual([off, on], [all - night, night]);
  }
});
