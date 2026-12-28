import test from 'node:test';
import assert from 'node:assert/strict';
import { score, verdict, shareText, aiName, weekTable, sheetSource } from '../src/sheet.mjs';
import { genrankQuestion } from '../src/view.mjs';

const nine = [540, 1080];
const sheet = { kind: 'kid', slug: 'x', question: '가상 소아과 추천해 줘', week: '2026-12-27', items: [
  { n: '가', s: 'a', p: 'kid/clinic/a/', h: [nine, nine, nine, nine, nine, null, null, null] },
  { n: '나', s: 'b', p: 'kid/clinic/b/', h: Array(8).fill([540, 1320]) },
  { n: '시간 자료 없음', s: 'c', p: 'kid/clinic/c/', h: Array(8).fill(null) },
  { n: '등록 없음', s: 'd', p: null, h: null }], by: [['openai/x', [0, 1, 3]], ['new/ai', [2, 3]]] };

test('고른 시각으로 채점하고 자료 없는 이름은 세지 않는다', () => {
  const s = score(sheet, new Date('2026-12-27T20:00:00+09:00'));
  assert.deepEqual(s.marks, ['closed', 'open', 'none', 'none']);
  assert.deepEqual(s.total, { open: 1, all: 2 });
  assert.deepEqual(s.by.map(({ open, all }) => [open, all]), [[1, 2], [0, 0]]);
  assert.equal(score(sheet, new Date('2026-12-28T10:00:00+09:00')).total.open, 2);
  assert.match(verdict(sheet, new Date('2026-12-28T03:00:00+09:00')), /모두 닫혔습니다/);
});

test('공유 문구에 질문과 시각과 결과가 들어간다', () => {
  assert.equal(shareText(sheet, new Date('2026-12-27T20:00:00+09:00')), 'AI 2곳에 “가상 소아과 추천해 줘”라고 묻고 12월 27일 일요일 20:00 기준으로 채점했더니: AI가 말한 2곳 중 문 연 곳은 1곳');
});

test('동물병원은 24시 표시만 본다', () => {
  const pet = { ...sheet, kind: 'pet', items: [{ n: '가', s: 'a', p: 'x', a: true }, { n: '나', s: 'b', p: 'y', a: false }], by: [['openai/x', [0, 1]]] };
  assert.deepEqual(score(pet, new Date()).total, { open: 1, all: 2 });
});

test('모르는 AI는 GenRank가 준 이름을 쓴다', () => {
  assert.equal(aiName('serpapi/naver-ai-mode'), '네이버 AI 탭');
  assert.equal(aiName('new/ai', { 'new/ai': '새 AI' }), '새 AI');
});

test('헛걸음 시간표는 요일과 시간마다 여는 곳을 센다', () => {
  const t = weekTable(sheet);
  assert.equal(t.all, 2);
  assert.equal(t.cells.length, 16);
  assert.deepEqual(t.cells[2], [2, 2, 2, 2, 2, 1, 1]); // 10시
  assert.deepEqual(t.cells[12], [1, 1, 1, 1, 1, 1, 1]); // 20시
  assert.equal(t.none, 21); // 8시, 22시, 23시에는 모두 닫힘
  const late = { ...sheet, items: [{ n: '밤', s: 'n', p: 'x', h: [null, null, null, null, null, null, [1200, 2000], null] }] };
  assert.equal(weekTable(late).cells[0][0], 1); // 일요일 밤에 시작해 월요일 아침까지
});

test('답안의 출처는 GenRank의 그 질문 페이지다', () => {
  assert.equal(genrankQuestion('kid', 'gg-bundang'), 'https://www.genrank.com/ko-kr/q/services-health-pediatrics--gg-bundang');
  assert.ok(sheetSource({ ...sheet, slug: 'gg-bundang' }).includes('/ko-kr/q/services-health-pediatrics--gg-bundang"'));
});
