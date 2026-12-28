import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItems, cleanTel, withArea, kidRow, petRow } from '../src/public.mjs';
import { createClient, summarizeResults } from '../src/genrank.mjs';

const XML = `<response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header><body><items><item><dutyName>가상&amp;소아청소년과의원</dutyName><dutyTel1>02-000-0000</dutyTel1><dutyAddr>가상로 1</dutyAddr><hpid>T1</hpid><wgs84Lat>37.5</wgs84Lat><wgs84Lon>127.0</wgs84Lon><dutyTime1s>0900</dutyTime1s><dutyTime1c>1800</dutyTime1c></item></items><totalCount>1</totalCount></body></response>`;

test('병원 자료를 읽는다', () => {
  const { items, total } = parseItems(XML);
  assert.equal(total, 1);
  const row = kidRow({ ...items[0], dutyTel1: '02-123-4567' });
  assert.deepEqual(row.slice(0, 6), ['T1', '가상&소아청소년과의원', '02-123-4567', 37.5, 127, '가상로 1']);
  assert.deepEqual(row[6][0], [540, 1080]);
  assert.equal(row[6][6], null);
  assert.equal(kidRow({ ...items[0], wgs84Lat: '' }), null);
});

test('열쇠 오류를 빈 자료로 넘기지 않는다', () => {
  assert.throws(() => parseItems('<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</errMsg></cmmMsgHeader></OpenAPI_ServiceResponse>'), /NOT_REGISTERED/);
  assert.throws(() => parseItems('<response><header><resultCode>22</resultCode><resultMsg>LIMITED</resultMsg></header></response>'), /22/);
});

test('개인 휴대전화는 싣지 않는다', () => {
  assert.equal(cleanTel('010-1234-5678'), null);
  assert.equal(cleanTel('02 123-4567'), '02123-4567');
  assert.equal(cleanTel('1588-1234'), '1588-1234');
  assert.equal(cleanTel(''), null);
  assert.equal(cleanTel('000-0000-0000'), null);
});

test('동물병원 좌표를 바꾸고, 좌표가 없으면 뺀다', () => {
  const x = { MNG_NO: 'P1', BPLC_NM: '가상동물병원', TELNO: '', CRD_INFO_X: '1', CRD_INFO_Y: '1', ROAD_NM_ADDR: '', LOTNO_ADDR: '가상동 1' };
  assert.deepEqual(petRow(x, () => [127, 37.5]), ['P1', '가상동물병원', null, 37.5, 127, '가상동 1']);
  assert.equal(petRow({ ...x, CRD_INFO_X: '' }, () => [127, 37.5]), null);
});

test('답변 원문은 남기지 않고 이름과 답의 수만 남긴다', () => {
  const e = { id: '1', slug: 's', name: '가상동물병원' };
  const s = summarizeResults({ week_start: '2026-12-27', question: { text: '질문' }, responses: [{ model_id: 'x/ai', status: 'ok', response_text: '원문', entities: [e, e] }, { status: 'failed', entities: [e] }] });
  assert.deepEqual(s.names, [{ slug: 's', name: '가상동물병원', answers: 1 }]);
  assert.ok(!JSON.stringify(s).includes('원문'));
  assert.deepEqual(s.by, [['x/ai', ['s']]]);
});

test('하루 한도를 다 쓰면 바로 멈춘다', async () => {
  let n = 0;
  const get = createClient('시험용', { wait: async () => {}, fetchImpl: async () => { n += 1; return { ok: false, status: 429, json: async () => ({ code: 'QUOTA_EXCEEDED' }), headers: new Headers() }; } });
  await assert.rejects(get('/regions'), /QUOTA/);
  assert.equal(n, 1);
});

test('지역번호가 빠진 번호에 지역번호를 붙인다', () => {
  assert.equal(withArea('22222222', '서울특별시 가상구'), '02-2222-2222');
  assert.equal(withArea('222-2222', '경상남도 가상시'), '055-222-2222');
  assert.equal(withArea('1588-2222', '서울특별시 가상구'), '1588-2222');
  assert.equal(withArea('031-222-2222', '경기도 가상시'), '031-222-2222');
  assert.equal(withArea('222-2222', '알 수 없음'), null);
});
