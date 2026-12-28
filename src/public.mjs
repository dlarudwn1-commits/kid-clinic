// 공공데이터포털 자료를 이 앱이 쓰는 모양으로 바꾼다.
import { parseRange } from './hours.mjs';
import { inKorea } from './geo.mjs';

const unxml = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();

export function parseItems(xml) {
  const err = xml.match(/<(?:returnAuthMsg|errMsg)>([^<]*)/);
  if (err) throw new Error(`공공데이터포털: ${err[1]}`);
  const code = xml.match(/<resultCode>\s*([^<]*)/)?.[1]?.trim();
  if (code && !/^0+$/.test(code)) throw new Error(`공공데이터포털 ${code}: ${xml.match(/<resultMsg>([^<]*)/)?.[1] ?? ''}`);
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, body]) => Object.fromEntries([...body.matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(([, k, v]) => [k, unxml(v)])));
  return { items, total: Number(xml.match(/<totalCount>\s*(\d+)/)?.[1] ?? items.length) };
}

/** 개인 휴대전화로 보이는 번호와 모양이 맞지 않는 번호는 싣지 않는다. */
export function cleanTel(tel) {
  const t = String(tel ?? '').replace(/[^\d-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const n = t.replace(/-/g, '');
  if (/^01/.test(n) || n.length < 8 || n.length > 12 || /^0+$/.test(n)) return null;
  return t;
}

/** @returns [id, 이름, 전화, 위도, 경도, 주소, 요일별 시간(8개)] */
export function kidRow(x) {
  const p = { lat: Number(x.wgs84Lat), lon: Number(x.wgs84Lon) };
  if (!x.dutyName || !inKorea(p)) return null;
  const hours = Array.from({ length: 8 }, (_, i) => parseRange(x[`dutyTime${i + 1}s`], x[`dutyTime${i + 1}c`]));
  return [x.hpid, x.dutyName, cleanTel(x.dutyTel1), +p.lat.toFixed(5), +p.lon.toFixed(5), x.dutyAddr ?? '', hours];
}

/** 인허가 자료의 좌표(EPSG:5174)는 toWgs로 바꿔 받는다. */
export function petRow(x, toWgs) {
  const [cx, cy] = [Number(x.CRD_INFO_X), Number(x.CRD_INFO_Y)];
  if (!x.BPLC_NM || !(cx > 0) || !(cy > 0)) return null;
  const [lon, lat] = toWgs([cx, cy]);
  if (!inKorea({ lat, lon })) return null;
  return [x.MNG_NO, x.BPLC_NM, cleanTel(x.TELNO), +lat.toFixed(5), +lon.toFixed(5), x.ROAD_NM_ADDR || x.LOTNO_ADDR || ''];
}
